import mongoose from 'mongoose';
import ChatConversation from '../models/ChatConversation.js';
import ChatMessage from '../models/ChatMessage.js';
import User, { DRIVER_STATUS, USER_ROLES } from '../models/User.js';
import Vehicle, { VEHICLE_STATUS } from '../models/Vehicle.js';
import Review, { REVIEW_STATUS } from '../models/Review.js';
import Booking, { BOOKING_STATUS } from '../models/Booking.js';
import CommissionDiscount from '../models/CommissionDiscount.js';
import TourBrief from '../models/TourBrief.js';
import { sanitizeMessageContent } from '../utils/chatSanitizer.js';
import { hasVehicleDateConflict, VEHICLE_UNAVAILABLE_MESSAGE } from '../utils/vehicleAvailability.js';
import { createChatMessage } from '../services/chatService.js';
import { checkMessagingSuspension } from '../utils/messagingSuspension.js';
import { offerExpiresAt, isOfferBookable } from '../utils/offerExpiry.js';
import {
  checkTravellerBookingLock,
  travellerBookingLockMap,
} from '../utils/travellerBookingLock.js';
import { observeDriverSend } from '../services/abuseSignals.js';
import { notifyUser } from '../services/expoPushService.js';
import { mapAssetUrls, buildAssetUrl } from '../utils/assetUtils.js';
import { normalizeOfferInclusions } from '../utils/offerInclusions.js';
import { travellerSnapshotFor, haveConfirmedBooking } from '../utils/travellerContact.js';
import { attachOfferAssurances } from '../utils/offerAssurances.js';

const isValidObjectId = (value) => mongoose.Types.ObjectId.isValid(value);

const findActiveCommissionDiscount = async (referenceDate) => {
  const target = referenceDate instanceof Date ? referenceDate : new Date(referenceDate);
  if (Number.isNaN(target.getTime())) {
    return null;
  }
  return CommissionDiscount.findOne({
    active: true,
    startDate: { $lte: target },
    endDate: { $gte: target },
  })
    .sort({ discountRate: -1, startDate: -1 })
    .lean();
};

// Offers are driver-typed flat totals with no discount baked in (see
// sendOffer) — this computes the same promo a traveller would see at
// checkout, so the offer bubble can preview what they'd actually pay.
//
// Keyed to "now" (the moment the traveller is looking at / accepting the offer)
// rather than the trip dates, because a promo window is a booking window — and
// because that is the date Booking.applyCommissionRules will use when this offer
// is accepted, so the preview and the real charge always agree.
const buildOfferDiscount = async (offer) => {
  if (!Number.isFinite(offer?.totalPrice)) {
    return null;
  }
  const activeDiscount = await findActiveCommissionDiscount(new Date());
  const discountRate =
    activeDiscount && typeof activeDiscount.discountRate === 'number'
      ? Math.max(activeDiscount.discountRate, 0)
      : 0;
  if (!activeDiscount || discountRate <= 0) {
    return null;
  }
  const discountPercent =
    activeDiscount.discountPercent ?? Math.round(discountRate * 100 * 100) / 100;
  const amount = Math.round(offer.totalPrice * discountRate * 100) / 100;
  const payableTotal = Math.max(Math.round((offer.totalPrice - amount) * 100) / 100, 0);
  return {
    id: activeDiscount._id?.toString?.() || activeDiscount.id,
    name: activeDiscount.name,
    description: activeDiscount.description,
    discountRate,
    discountPercent,
    amount,
    payableTotal,
    startDate: activeDiscount.startDate,
    endDate: activeDiscount.endDate,
    status: activeDiscount.status || 'active',
  };
};

// Vehicle photos are stored as raw values (Cloudinary URLs, or legacy relative
// upload paths). mapAssetUrls turns the legacy ones into absolute URLs and leaves
// Cloudinary ones alone, so the chat bubble can render them directly.
const withVehicleImageUrls = (offer, req) => {
  if (offer?.vehicle && Array.isArray(offer.vehicle.images)) {
    offer.vehicle.images = mapAssetUrls(offer.vehicle.images, req);
  }
  return offer;
};

const normalizeDateInput = (value) => {
  if (!value) {
    return null;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return date;
};

// Shapes a populated driver doc for the "other participant" view — only
// surfaces the license type once it's admin-approved, same rule as every
// other public-facing driver payload.
const shapeDriverParticipant = (driverDoc, req) => {
  const json = driverDoc?.toJSON?.();
  if (!json) return null;
  return {
    id: json.id,
    name: json.name,
    role: json.role,
    profilePhoto: json.profilePhoto ? buildAssetUrl(json.profilePhoto, req) : null,
    licenseType: json.licenseStatus === 'approved' ? json.licenseType || null : null,
  };
};

const mapConversationResponse = (conversation, currentUserId) => {
  const view = conversation.toJSON();
  // traveler may be populated (an object), so compare its id, not the object.
  const travelerId = (view.traveler?._id || view.traveler?.id || view.traveler)?.toString?.();
  const isTraveler = travelerId === currentUserId;
  return {
    id: view.id,
    traveler: view.traveler,
    driver: view.driver,
    vehicle: view.vehicle,
    status: view.status,
    lastMessageAt: view.lastMessageAt,
    lastMessage: view.lastMessage,
    unreadCount: isTraveler ? view.travelerUnreadCount : view.driverUnreadCount,
    createdAt: view.createdAt,
    updatedAt: view.updatedAt,
  };
};

const markConversationAsRead = async (conversation, userId) => {
  const isTraveler = conversation.traveler.toString() === userId;
  if (isTraveler) {
    conversation.travelerUnreadCount = 0;
  } else if (conversation.driver.toString() === userId) {
    conversation.driverUnreadCount = 0;
  }
  await conversation.save();
};

// Push the driver about a traveller's message (best effort, never blocks the request).
const pushDriverAboutMessage = ({ driverId, travellerId, conversationId, content }) =>
  User.findById(travellerId)
    .select('name')
    .lean()
    .then((traveller) =>
      notifyUser(String(driverId?._id ?? driverId), {
        title: traveller?.name || 'New message',
        body: String(content || '').trim().slice(0, 140),
        data: { type: 'message', conversationId: String(conversationId) },
      })
    )
    .catch((error) => console.error('Driver message push error:', error.message));

export const startConversation = async (req, res) => {
  const { driverId, vehicleId, message: initialMessage } = req.body || {};

  if (req.user.role !== USER_ROLES.GUEST) {
    return res.status(403).json({ message: 'Only travellers can start conversations.' });
  }

  if (!isValidObjectId(driverId)) {
    return res.status(400).json({ message: 'Driver identifier is required.' });
  }

  if (vehicleId && !isValidObjectId(vehicleId)) {
    return res.status(400).json({ message: 'Vehicle identifier is invalid.' });
  }

  try {
    const driver = await User.findOne({
      _id: driverId,
      role: USER_ROLES.DRIVER,
      driverStatus: DRIVER_STATUS.APPROVED,
    }).select('id name driverStatus commissionFrozenAt');

    if (!driver) {
      return res.status(404).json({ message: 'Driver not found or unavailable.' });
    }
    // Frozen for unpaid commission: they couldn't reply, so don't open a new chat.
    if (driver.commissionFrozenAt) {
      return res.status(403).json({ message: 'This driver is not taking new requests right now. Please choose another driver.' });
    }

    let vehicle = null;
    if (vehicleId) {
      vehicle = await Vehicle.findOne({
        _id: vehicleId,
        driver: driver.id,
        status: VEHICLE_STATUS.APPROVED,
        deletedAt: null,
      }).select('id model');

      if (!vehicle) {
        return res.status(404).json({ message: 'Vehicle not available for this driver.' });
      }
    }

    const existingConversation = await ChatConversation.findOne({
      traveler: req.user.id,
      driver: driver.id,
      vehicle: vehicle ? vehicle.id : null,
    })
      .populate('traveler', 'id name role')
      .populate('driver', 'id name role')
      .populate('vehicle', 'id model pricePerDay');

    if (existingConversation) {
      let createdMessage = null;
      if (initialMessage && initialMessage.trim()) {
        createdMessage = await createChatMessage({
          conversation: existingConversation,
          senderId: req.user.id,
          senderRole: USER_ROLES.GUEST,
          content: initialMessage,
        });
        pushDriverAboutMessage({
          driverId: driver.id,
          travellerId: req.user.id,
          conversationId: existingConversation._id,
          content: initialMessage,
        });
      }

      return res.status(200).json({
        conversation: mapConversationResponse(existingConversation, req.user.id),
        message: createdMessage ? createdMessage.toJSON() : null,
        reuse: true,
      });
    }

    const conversation = new ChatConversation({
      traveler: req.user.id,
      driver: driver.id,
      vehicle: vehicle ? vehicle.id : null,
      createdBy: req.user.id,
      status: 'active',
      travelerUnreadCount: 0,
      driverUnreadCount: 0,
    });

    await conversation.save();

    conversation.traveler = req.user.id;
    conversation.driver = driver.id;
    if (vehicle) {
      conversation.vehicle = vehicle.id;
    }

    let createdMessage = null;
    if (initialMessage && initialMessage.trim()) {
      createdMessage = await createChatMessage({
        conversation,
        senderId: req.user.id,
        senderRole: USER_ROLES.GUEST,
        content: initialMessage,
      });
      pushDriverAboutMessage({
        driverId: driver.id,
        travellerId: req.user.id,
        conversationId: conversation._id,
        content: initialMessage,
      });
    } else {
      // Ensure unread counters stay accurate
      await conversation.save();
    }

    const responseConversation = await ChatConversation.findById(conversation.id)
      .populate('traveler', 'id name role')
      .populate('driver', 'id name role')
      .populate('vehicle', 'id model pricePerDay');

    return res.status(201).json({
      conversation: mapConversationResponse(responseConversation, req.user.id),
      message: createdMessage ? createdMessage.toJSON() : null,
      reuse: false,
    });
  } catch (error) {
    console.error('Start conversation error:', error);
    return res.status(500).json({ message: 'Unable to start conversation right now.' });
  }
};

export const listConversations = async (req, res) => {
  try {
    const conversations = await ChatConversation.find({
      $or: [{ traveler: req.user.id }, { driver: req.user.id }],
    })
      .populate('traveler', 'id name role')
      .populate('driver', 'id name role profilePhoto licenseType licenseStatus')
      .populate('vehicle', 'id model pricePerDay')
      .populate('lastMessage')
      .sort({ lastMessageAt: -1, updatedAt: -1 })
      .limit(100);

    // Only a driver's own rows can be locked; a traveller's inbox is never gated.
    const driverRows = conversations.filter(
      (conversation) => (conversation.driver?._id || conversation.driver)?.toString() === req.user.id
    );
    const lockMap = await travellerBookingLockMap({
      driverId: req.user.id,
      conversations: driverRows.map((conversation) => ({
        id: conversation._id,
        traveler: conversation.traveler?._id || conversation.traveler,
      })),
    });

    // The most recent offer in each conversation, so the inbox can show its
    // price without opening the thread. One query for the whole page.
    const latestOffers = await ChatMessage.aggregate([
      { $match: { conversation: { $in: conversations.map((conversation) => conversation._id) }, type: 'offer' } },
      { $sort: { createdAt: -1 } },
      { $group: { _id: '$conversation', offer: { $first: '$offer' }, sentAt: { $first: '$createdAt' } } },
    ]);
    const latestOfferMap = new Map(latestOffers.map((entry) => [entry._id.toString(), entry]));

    const payload = conversations.map((conversation) => {
      const mapped = mapConversationResponse(conversation, req.user.id);
      mapped.locked = lockMap.get(conversation._id.toString()) || false;
      const latest = latestOfferMap.get(conversation._id.toString());
      mapped.latestOffer = latest?.offer
        ? {
            totalPrice: latest.offer.totalPrice,
            currency: latest.offer.currency,
            status: latest.offer.status,
            expiresAt: latest.offer.expiresAt || null,
            sentAt: latest.sentAt,
          }
        : null;
      if (conversation.lastMessage) {
        const { readBy, ...lastMessage } = conversation.lastMessage.toJSON();
        const travelerId = (conversation.traveler?._id || conversation.traveler)?.toString();
        const driverId = (conversation.driver?._id || conversation.driver)?.toString();
        const recipientId = req.user.id === travelerId ? driverId : travelerId;
        const mine = lastMessage.sender?.toString() === req.user.id;
        // Same receipt rule as withReadReceipts: only meaningful on your own message.
        mapped.lastMessage = {
          ...lastMessage,
          mine,
          readByRecipient: mine
            ? Array.isArray(readBy) && readBy.some((reader) => reader?.toString() === recipientId)
            : null,
        };
      }
      mapped.participants = {
        traveler: conversation.traveler?.toJSON?.() || null,
        driver: shapeDriverParticipant(conversation.driver, req),
      };
      mapped.vehicle = conversation.vehicle?.toJSON?.() || null;
      return mapped;
    });

    return res.json({ conversations: payload });
  } catch (error) {
    console.error('List conversations error:', error);
    return res.status(500).json({ message: 'Unable to load conversations.' });
  }
};

// Read receipts. A message is "read" once the OTHER party has it in readBy —
// readBy also contains the sender (set on create) and is topped up whenever either
// side fetches the thread, so it can never be treated as a plain "anyone read it".
const withReadReceipts = (messages, { viewerId, recipientId }) =>
  messages.map(({ readBy, ...message }) => {
    const senderId = (message.sender?._id || message.sender?.id || message.sender)?.toString();
    const mine = senderId === viewerId;
    return {
      ...message,
      id: message._id.toString(),
      _id: undefined,
      // Only meaningful on your OWN messages. Null on incoming ones, because
      // readBy always contains the sender, so "the other party has it in readBy"
      // would be trivially true there and read as a receipt that isn't one.
      readByRecipient: mine
        ? Array.isArray(readBy) && readBy.some((reader) => reader?.toString() === recipientId)
        : null,
    };
  });

// The active booking (if any) between a conversation's two parties, shaped for the chat
// notice + the booking-details view on both ends.
const findConversationBooking = async (conversation, viewer) => {
  const booking = await Booking.findOne({
    driver: conversation.driver,
    travelerUser: conversation.traveler,
    status: { $nin: [BOOKING_STATUS.CANCELLED, BOOKING_STATUS.REJECTED] },
  })
    .sort({ createdAt: -1 })
    .populate('vehicle', 'model')
    .lean();

  if (!booking) {
    return null;
  }

  // Drivers see a review once it is published; travellers always see their own.
  const review = await Review.findOne({
    booking: booking._id,
    ...(viewer?.id === conversation.driver.toString() ? { status: REVIEW_STATUS.APPROVED } : {}),
  })
    .select('rating title comment images createdAt')
    .lean();

  return {
    id: booking._id.toString(),
    status: booking.status,
    review: review
      ? {
          id: review._id.toString(),
          rating: review.rating,
          title: review.title || '',
          comment: review.comment,
          images: mapAssetUrls(review.images || []),
          submittedAt: review.createdAt,
        }
      : null,
    startDate: booking.startDate,
    endDate: booking.endDate,
    traveler: travellerSnapshotFor(booking, viewer),
    startPoint: booking.startPoint || null,
    endPoint: booking.endPoint || null,
    flightNumber: booking.flightNumber || null,
    arrivalTime: booking.arrivalTime || null,
    departureTime: booking.departureTime || null,
    specialRequests: booking.specialRequests || null,
    vehicleModel: booking.vehicle?.model || null,
    totalPrice: booking.totalPrice,
    totalDays: booking.totalDays,
  };
};

export const fetchMessages = async (req, res) => {
  const { conversationId } = req.params;
  const limit = Math.min(Number(req.query.limit) || 50, 100);
  const before = req.query.before;

  if (!isValidObjectId(conversationId)) {
    return res.status(400).json({ message: 'Invalid conversation identifier.' });
  }

  try {
    const conversation = await ChatConversation.findById(conversationId);

    if (!conversation) {
      return res.status(404).json({ message: 'Conversation not found.' });
    }

    const isParticipant =
      conversation.traveler.toString() === req.user.id ||
      conversation.driver.toString() === req.user.id;

    if (!isParticipant) {
      return res.status(403).json({ message: 'Access denied.' });
    }

    const filters = { conversation: conversationId };

    if (before && isValidObjectId(before)) {
      const beforeMessage = await ChatMessage.findById(before).select('createdAt');
      if (beforeMessage) {
        filters.createdAt = { $lt: beforeMessage.createdAt };
      }
    }

    const messages = await ChatMessage.find(filters)
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('sender', 'id name role')
      .populate('offer.vehicle', 'id model pricePerDay images')
      .lean();

    await Promise.all(
      messages
        .filter((message) => message.type === 'offer' && message.offer)
        .map(async (message) => {
          message.offer.discount = await buildOfferDiscount(message.offer);
          withVehicleImageUrls(message.offer, req);
        })
    );
    await attachOfferAssurances(messages, conversation.driver);

    await ChatMessage.updateMany(
      { conversation: conversationId, readBy: { $ne: req.user.id } },
      { $addToSet: { readBy: req.user.id } }
    );

    await markConversationAsRead(conversation, req.user.id);

    const booking = await findConversationBooking(conversation, req.user);
    // Phone numbers and emails go through in this chat (links never do).
    const contactAllowed = await haveConfirmedBooking(conversation.driver, conversation.traveler);

    // Drivers only: travellers are never locked out of a thread.
    const isDriver = conversation.driver.toString() === req.user.id;
    const locked = isDriver
      ? await checkTravellerBookingLock({
          driverId: req.user.id,
          travelerId: conversation.traveler,
          conversationId: conversation._id,
        })
      : null;

    return res.json({
      messages: withReadReceipts(messages.reverse(), {
        viewerId: req.user.id,
        recipientId:
          conversation.traveler.toString() === req.user.id
            ? conversation.driver.toString()
            : conversation.traveler.toString(),
      }),
      booking,
      contactAllowed,
      locked: Boolean(locked),
      lockReason: locked?.code || null,
      lockMessage: locked?.message || null,
    });
  } catch (error) {
    console.error('Fetch messages error:', error);
    return res.status(500).json({ message: 'Unable to load messages.' });
  }
};

export const sendMessage = async (req, res) => {
  const { conversationId } = req.params;
  const { body } = req.body || {};

  if (!isValidObjectId(conversationId)) {
    return res.status(400).json({ message: 'Invalid conversation identifier.' });
  }

  if (!body || !body.trim()) {
    return res.status(400).json({ message: 'Message content cannot be empty.' });
  }

  try {
    const conversation = await ChatConversation.findById(conversationId);

    if (!conversation) {
      return res.status(404).json({ message: 'Conversation not found.' });
    }

    let senderRole = null;
    if (conversation.traveler.toString() === req.user.id) {
      senderRole = USER_ROLES.GUEST;
    } else if (conversation.driver.toString() === req.user.id) {
      senderRole = USER_ROLES.DRIVER;
    } else {
      return res.status(403).json({ message: 'Access denied.' });
    }

    // Only drivers can be frozen; travellers are never restricted.
    if (senderRole === USER_ROLES.DRIVER) {
      const suspended = await checkMessagingSuspension(req.user.id);
      if (suspended) return res.status(suspended.status).json({ message: suspended.message });

      const locked = await checkTravellerBookingLock({
        driverId: req.user.id,
        travelerId: conversation.traveler,
        conversationId: conversation._id,
      });
      if (locked) {
        return res.status(locked.status).json({ message: locked.message, code: locked.code });
      }
    }

    const message = await createChatMessage({
      conversation,
      senderId: req.user.id,
      senderRole,
      content: body,
    });

    // Observation only — records what would have tripped a limit, never blocks.
    if (senderRole === USER_ROLES.DRIVER) {
      observeDriverSend(req.user.id, { bodyHash: message.bodyHash });
    }

    const response = await ChatMessage.findById(message.id)
      .populate('sender', 'id name role')
      .lean();

    // Push the recipient (best effort; only drivers have registered devices).
    const recipientId =
      senderRole === USER_ROLES.GUEST
        ? conversation.driver.toString()
        : conversation.traveler.toString();
    const senderName = response?.sender?.name || 'New message';
    notifyUser(recipientId, {
      title: senderName,
      body: (body || '').trim().slice(0, 140),
      data: { type: 'message', conversationId },
    });

    // Freshly sent, so the recipient has not seen it: ticks start grey.
    return res.status(201).json({
      message: withReadReceipts([response], { viewerId: req.user.id, recipientId })[0],
    });
  } catch (error) {
    console.error('Send message error:', error);
    return res.status(500).json({ message: 'Unable to send message right now.' });
  }
};

export const markConversationRead = async (req, res) => {
  const { conversationId } = req.params;

  if (!isValidObjectId(conversationId)) {
    return res.status(400).json({ message: 'Invalid conversation identifier.' });
  }

  try {
    const conversation = await ChatConversation.findById(conversationId);

    if (!conversation) {
      return res.status(404).json({ message: 'Conversation not found.' });
    }

    const isParticipant =
      conversation.traveler.toString() === req.user.id ||
      conversation.driver.toString() === req.user.id;

    if (!isParticipant) {
      return res.status(403).json({ message: 'Access denied.' });
    }

    await markConversationAsRead(conversation, req.user.id);

    await ChatMessage.updateMany(
      { conversation: conversationId, readBy: { $ne: req.user.id } },
      { $addToSet: { readBy: req.user.id } }
    );

    return res.json({ success: true });
  } catch (error) {
    console.error('Mark conversation read error:', error);
    return res.status(500).json({ message: 'Unable to update conversation.' });
  }
};

export const sendOffer = async (req, res) => {
  const { conversationId } = req.params;
  const {
    startDate: startInput,
    endDate: endInput,
    vehicleId,
    totalPrice,
    totalKms,
    pricePerExtraKm,
    note,
    inclusions,
  } = req.body || {};

  if (!isValidObjectId(conversationId)) {
    return res.status(400).json({ message: 'Invalid conversation identifier.' });
  }

  if (!vehicleId || !isValidObjectId(vehicleId)) {
    return res.status(400).json({ message: 'Vehicle identifier is required.' });
  }

  const startDate = normalizeDateInput(startInput);
  const endDate = normalizeDateInput(endInput);

  if (!startDate || !endDate || endDate < startDate) {
    return res.status(400).json({ message: 'Start and end dates must be valid.' });
  }

  const normalizedTotalPrice = Number(totalPrice);
  const normalizedTotalKms = Number(totalKms);
  const normalizedExtraKmPrice = Number(pricePerExtraKm);

  if (
    Number.isNaN(normalizedTotalPrice) ||
    normalizedTotalPrice <= 0 ||
    Number.isNaN(normalizedTotalKms) ||
    normalizedTotalKms <= 0 ||
    Number.isNaN(normalizedExtraKmPrice) ||
    normalizedExtraKmPrice < 0
  ) {
    return res.status(400).json({ message: 'Offer pricing details are invalid.' });
  }

  // Guard against LKR amounts entered in the USD field: the extra-km rate is
  // capped at $1.00. Mirrors the web + mobile client validation.
  if (normalizedExtraKmPrice > 1) {
    return res
      .status(400)
      .json({ message: 'Extra km rate must be between $0.00 and $1.00 (USD).' });
  }

  try {
    const conversation = await ChatConversation.findById(conversationId);

    if (!conversation) {
      return res.status(404).json({ message: 'Conversation not found.' });
    }

    if (conversation.driver.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Only the assigned driver can send offers.' });
    }

    const suspended = await checkMessagingSuspension(req.user.id);
    if (suspended) return res.status(suspended.status).json({ message: suspended.message });

    const locked = await checkTravellerBookingLock({
      driverId: req.user.id,
      travelerId: conversation.traveler,
      conversationId: conversation._id,
    });
    if (locked) {
      return res.status(locked.status).json({ message: locked.message, code: locked.code });
    }

    const vehicle = await Vehicle.findOne({
      _id: vehicleId,
      driver: req.user.id,
      status: VEHICLE_STATUS.APPROVED,
      deletedAt: null,
    }).select('id model pricePerDay availability');

    if (!vehicle) {
      return res.status(404).json({ message: 'Only an approved vehicle can be offered.' });
    }

    if (await hasVehicleDateConflict(vehicle, startDate, endDate)) {
      return res.status(409).json({ message: VEHICLE_UNAVAILABLE_MESSAGE });
    }

    const { sanitized: sanitizedNote, violations, warning } = sanitizeMessageContent(note || '');

    const offerSummary = `Offer: ${vehicle.model} • ${startDate.toDateString()} - ${endDate.toDateString()} • $${normalizedTotalPrice.toFixed(
      0
    )} total`;

    // If this conversation's most recent offer came from a tour-brief response and
    // that brief is still open, carry the brief link forward onto revised/follow-up
    // offers too — otherwise booking a later offer in the same negotiation wouldn't
    // mark the brief as booked or decline competing drivers' pending offers on it.
    let inheritedBriefId = null;
    const priorBriefOffer = await ChatMessage.findOne({
      conversation: conversation._id,
      type: 'offer',
      'offer.brief': { $exists: true, $ne: null },
    })
      .sort({ createdAt: -1 })
      .select('offer.brief');
    if (priorBriefOffer?.offer?.brief) {
      const linkedBrief = await TourBrief.findById(priorBriefOffer.offer.brief).select('status');
      if (linkedBrief?.status === 'open') {
        inheritedBriefId = linkedBrief._id;
      }
    }

    const message = await createChatMessage({
      conversation,
      senderId: req.user.id,
      senderRole: USER_ROLES.DRIVER,
      content: offerSummary,
      type: 'offer',
      offer: {
        startDate,
        endDate,
        vehicle: vehicle.id,
        totalPrice: normalizedTotalPrice,
        totalKms: normalizedTotalKms,
        pricePerExtraKm: normalizedExtraKmPrice,
        currency: 'USD',
        expiresAt: offerExpiresAt({ startDate }),
        inclusions: normalizeOfferInclusions(inclusions),
        ...(inheritedBriefId ? { brief: inheritedBriefId } : {}),
      },
    });

    observeDriverSend(req.user.id, { bodyHash: message.bodyHash });

    if (sanitizedNote) {
      message.body = `${message.body}\n\nNotes: ${sanitizedNote}`;
      if (violations.length > 0) {
        message.warning =
          message.warning ||
          warning ||
          'Contact details and direct links are hidden for safety. Share plans without posting phone numbers, emails, or URLs.';
        const mergedViolations = new Set([...(message.violations || []), ...violations]);
        message.violations = Array.from(mergedViolations);
      }
      await message.save();
    }

    const response = await ChatMessage.findById(message.id)
      .populate('sender', 'id name role')
      .populate('offer.vehicle', 'id model pricePerDay images')
      .lean();
    withVehicleImageUrls(response.offer, req);
    await attachOfferAssurances([response], conversation.driver);

    // Traveller app: tell them an offer arrived (best effort).
    notifyUser(conversation.traveler.toString(), {
      title: `New offer from ${response?.sender?.name || 'a driver'}`,
      body: `$${Math.round(normalizedTotalPrice)} for your trip. Tap to compare.`,
      data: { type: 'offer', conversationId: conversation.id.toString() },
    });

    return res.status(201).json({
      message: withReadReceipts([response], {
        viewerId: req.user.id,
        recipientId: conversation.traveler.toString(),
      })[0],
    });
  } catch (error) {
    console.error('Send offer error:', error);
    return res.status(500).json({ message: 'Unable to send offer right now.' });
  }
};

// Reasons the traveller can pick when declining; sent to the driver in chat.
export const DECLINE_REASONS = {
  price: 'It is a little over my budget.',
  dates: 'My travel plans have changed.',
  vehicle: 'I need a different type of vehicle.',
  other_driver: 'I have already arranged my trip.',
};

/**
 * The traveller turns down an offer. It is marked declined (no longer bookable,
 * no expiry countdown or reminders), and a short message tells the driver in
 * chat, which also notifies them. Body: { reason?: key of DECLINE_REASONS, note? }.
 */
export const declineOffer = async (req, res) => {
  const { offerId } = req.params;
  if (!isValidObjectId(offerId)) {
    return res.status(400).json({ message: 'Invalid offer identifier.' });
  }

  try {
    const message = await ChatMessage.findById(offerId).populate('conversation');
    if (!message || message.type !== 'offer' || !message.conversation) {
      return res.status(404).json({ message: 'Offer not found.' });
    }
    const { conversation } = message;
    if (conversation.traveler.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Only the traveller can decline this offer.' });
    }
    if (!isOfferBookable(message.offer)) {
      return res.status(409).json({ message: 'This offer is no longer open.' });
    }

    message.offer.status = 'declined';
    message.offer.declinedAt = new Date();
    message.offer.declinedBy = 'traveller';
    await message.save();

    const reason = DECLINE_REASONS[req.body?.reason] || '';
    const { sanitized: note } = sanitizeMessageContent(String(req.body?.note || '').slice(0, 500));
    const model = (await Vehicle.findById(message.offer.vehicle).select('model').lean())?.model;
    const content = [
      // Friendly on purpose: a blunt refusal made some drivers reply angrily.
      `Thank you for your offer${model ? ` for the ${model}` : ''}. I won't be going ahead with it this time.`,
      reason,
      note ? note.trim() : '',
    ]
      .filter(Boolean)
      .join(' ');
    await createChatMessage({
      conversation,
      senderId: req.user.id,
      senderRole: USER_ROLES.GUEST,
      content,
    });
    pushDriverAboutMessage({
      driverId: conversation.driver,
      travellerId: req.user.id,
      conversationId: conversation._id,
      content,
    });

    return res.json({ offer: { id: message._id.toString(), status: 'declined' } });
  } catch (error) {
    console.error('Decline offer error:', error);
    return res.status(500).json({ message: 'Unable to decline this offer right now.' });
  }
};

export const fetchOffer = async (req, res) => {
  const { offerId } = req.params;

  if (!isValidObjectId(offerId)) {
    return res.status(400).json({ message: 'Invalid offer identifier.' });
  }

  try {
    const message = await ChatMessage.findById(offerId)
      .populate('conversation')
      .populate('offer.vehicle', 'id model pricePerDay driver images')
      .lean();

    if (!message || message.type !== 'offer') {
      return res.status(404).json({ message: 'Offer not found.' });
    }

    const { conversation } = message;

    if (
      conversation.traveler.toString() !== req.user.id &&
      conversation.driver.toString() !== req.user.id
    ) {
      return res.status(403).json({ message: 'Access denied.' });
    }

    // The quote request this offer answers: checkout pre-fills the passengers from it.
    await attachOfferAssurances([message], conversation.driver);

    const brief = message.offer.brief
      ? await TourBrief.findById(message.offer.brief).select('adults children').lean().catch(() => null)
      : null;

    return res.json({
      offer: {
        id: message._id.toString(),
        conversationId: conversation._id.toString(),
        adults: brief?.adults ?? null,
        children: brief?.children ?? null,
        startDate: message.offer.startDate,
        endDate: message.offer.endDate,
        totalPrice: message.offer.totalPrice,
        totalKms: message.offer.totalKms,
        pricePerExtraKm: message.offer.pricePerExtraKm,
        inclusions: message.offer.inclusions,
        assurances: message.offer.assurances,
        currency: message.offer.currency,
        vehicle: withVehicleImageUrls(message.offer, req).vehicle,
        // Checkout prices an offer off this, not off the vehicle's daily-rate
        // quote — the offer total is a flat price the driver set, so a discount
        // computed against the rate-card total would be the wrong amount.
        discount: await buildOfferDiscount(message.offer),
        note: message.body,
        warning: message.warning,
        createdAt: message.createdAt,
        driverId: conversation.driver.toString(),
        travelerId: conversation.traveler.toString(),
      },
    });
  } catch (error) {
    console.error('Fetch offer error:', error);
    return res.status(500).json({ message: 'Unable to load offer details.' });
  }
};
