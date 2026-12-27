import mongoose from 'mongoose';
import TourBrief, { BRIEF_LANGUAGES } from '../models/TourBrief.js';
import ChatConversation from '../models/ChatConversation.js';
import ChatMessage from '../models/ChatMessage.js';
import Vehicle, { VEHICLE_STATUS } from '../models/Vehicle.js';
import User from '../models/User.js';
import Review, { REVIEW_STATUS } from '../models/Review.js';
import { DRIVER_STATUS, USER_ROLES, LICENSE_TYPES, LICENSE_STATUS } from '../models/User.js';
import {
  getSetting,
  SETTING_KEYS,
  BRIEF_ALERT_EMAIL_MODES,
  normalizeBriefAlertEmailMode,
} from '../models/Setting.js';
import { createChatMessage } from '../services/chatService.js';
import { checkMessagingSuspension } from '../utils/messagingSuspension.js';
import { observeDriverSend } from '../services/abuseSignals.js';
import { sendBriefAlertEmail, sendQuoteRequestReceivedEmail } from '../services/emailService.js';
import { buildEmailPreferencesUrl, sendOfferArrivalEmail } from '../services/quoteFollowUpService.js';
import { sendExpoPushNotifications, notifyUser } from '../services/expoPushService.js';
import { expiredBefore } from '../services/briefExpiryService.js';
import { sendRedditLead } from '../services/redditConversionsService.js';
import { sanitizeMessageContent } from '../utils/chatSanitizer.js';
import { offerExpiresAt } from '../utils/offerExpiry.js';
import { hasVehicleDateConflict, VEHICLE_UNAVAILABLE_MESSAGE } from '../utils/vehicleAvailability.js';
import { buildAssetUrl, mapAssetUrls } from '../utils/assetUtils.js';
import { normalizeOfferInclusions } from '../utils/offerInclusions.js';

const isValidObjectId = (value) => mongoose.Types.ObjectId.isValid(value);

const parseDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const normalizeNumber = (value, fallback = 0) => {
  const parsed = Number(value);
  if (Number.isNaN(parsed)) {
    return fallback;
  }
  return parsed;
};

const ALLOWED_MAX_OFFERS = [10, 15, 20];
// Only the two types the traveller form offers; National Guide Lecturer is not
// selectable because no driver currently holds one.
const SELECTABLE_LICENSE_TYPES = [LICENSE_TYPES.TOURIST_DRIVER, LICENSE_TYPES.CHAUFFEUR_GUIDE_LECTURER];

export const isDriverTypeSelectionEnabled = () =>
  getSetting(SETTING_KEYS.BRIEF_DRIVER_TYPE_SELECTION, true).then((v) => v !== false);

// Why a driver may not quote on this brief. null reason = they can.
const eligibilityFor = (source, responses, viewer) => {
  if (!viewer || viewer.role !== USER_ROLES.DRIVER) return { canRespond: false, reason: null };
  // Already quoted: they keep the brief and their chat, they just can't quote twice.
  const already = responses.some((r) => (r.driver?.id || r.driver?.toString?.()) === viewer.id);
  if (already) return { canRespond: false, reason: 'already_responded' };
  const max = Number(source.maxOffers) || null;
  if (max && responses.length >= max) return { canRespond: false, reason: 'limit_reached' };
  const required = source.requiredLicenseType || null;
  if (required && !(viewer.licenseStatus === LICENSE_STATUS.APPROVED && viewer.licenseType === required)) {
    return { canRespond: false, reason: 'license_mismatch' };
  }
  return { canRespond: true, reason: null };
};

const toPlainBrief = (brief, currentUserId = null, viewer = null) => {
  const source = typeof brief.toJSON === 'function' ? brief.toJSON() : brief;
  const responses = Array.isArray(source.responses) ? source.responses : [];
  const travelerId =
    typeof source.traveler === 'object' && source.traveler !== null && source.traveler.id
      ? source.traveler.id
      : source.traveler?.toString?.();
  const isOwner = Boolean(currentUserId) && travelerId === currentUserId;

  // Drivers browse every traveller's message on the open-briefs board, so it's
  // redacted here for anyone but the traveller themselves — otherwise a phone
  // number or email in the free-text description lets a driver contact them
  // directly, bypassing chat before a booking exists. Sanitizing on read
  // (rather than at creation) means it applies to briefs already in the
  // database too, not just new ones.
  const { sanitized: displayMessage, violations } = isOwner
    ? { sanitized: source.message, violations: [] }
    : sanitizeMessageContent(source.message);

  return {
    id: source.id || source._id?.toString(),
    traveler: source.traveler,
    startDate: source.startDate,
    endDate: source.endDate,
    startLocation: source.startLocation,
    endLocation: source.endLocation,
    adults: source.adults,
    children: source.children,
    message: displayMessage,
    contactHidden: violations.length > 0,
    country: source.country,
    status: source.status,
    offersCount: typeof source.offersCount === 'number' ? source.offersCount : responses.length,
    maxOffers: source.maxOffers ?? null,
    requiredLicenseType: source.requiredLicenseType ?? null,
    language: source.language ?? null,
    eligibility: eligibilityFor(source, responses, viewer),
    lastResponseAt: source.lastResponseAt,
    createdAt: source.createdAt,
    updatedAt: source.updatedAt,
    hasResponded:
      Boolean(currentUserId) &&
      responses.some(
        (response) => response.driver?.toString?.() === currentUserId
      ),
    isOwner,
  };
};

const notifyApprovedDriversOfBrief = async (brief) => {
  try {
    const drivers = await User.find({
      role: USER_ROLES.DRIVER,
      driverStatus: DRIVER_STATUS.APPROVED,
      email: { $exists: true, $ne: '' },
      // Frozen for unpaid commission: they can't quote, so don't alert them.
      commissionFrozenAt: null,
    }).select('name email role driverStatus expoPushTokens briefAlertEmailOptIn');

    if (!drivers.length) {
      return;
    }

    const emailMode = normalizeBriefAlertEmailMode(await getSetting(SETTING_KEYS.BRIEF_ALERT_EMAILS));
    const emailRecipients =
      emailMode === BRIEF_ALERT_EMAIL_MODES.OFF
        ? []
        : emailMode === BRIEF_ALERT_EMAIL_MODES.WITHOUT_APP
          ? // Drivers with the app get the push instead, unless an admin has
            // opted them back in to the email.
            drivers.filter((driver) => !driver.expoPushTokens?.length || driver.briefAlertEmailOptIn)
          : drivers;

    await sendBriefAlertEmail({ drivers: emailRecipients, brief });

    // Push to approved drivers' mobile apps (best effort).
    const tokens = drivers.flatMap((d) => d.expoPushTokens || []);
    const route = [brief.startLocation, brief.endLocation].filter(Boolean).join(' to ');
    sendExpoPushNotifications(tokens, {
      title: 'New tour brief',
      body: route ? `${route} — tap to send an offer.` : 'A traveller posted a new trip.',
      data: { type: 'brief', briefId: brief.id },
    });
  } catch (error) {
    console.error('Brief notification error:', error);
  }
};

export const createBrief = async (req, res) => {
  if (req.user.role !== USER_ROLES.GUEST) {
    return res.status(403).json({ message: 'Only travellers can create tour briefs.' });
  }

  const {
    startDate: startInput,
    endDate: endInput,
    startLocation = '',
    endLocation = '',
    adults,
    children = 0,
    message = '',
    country = '',
    maxOffers = null,
    requiredLicenseType = null,
    language = null,
  } = req.body || {};

  const startDate = parseDate(startInput);
  const endDate = parseDate(endInput);

  if (!startDate || !endDate || endDate < startDate) {
    return res.status(400).json({ message: 'Please provide a valid start and end date.' });
  }

  let normalizedMaxOffers = null;
  if (maxOffers !== null && maxOffers !== undefined && maxOffers !== '') {
    normalizedMaxOffers = Number(maxOffers);
    if (!ALLOWED_MAX_OFFERS.includes(normalizedMaxOffers)) {
      return res.status(400).json({ message: 'Quotation limit must be 10, 15 or 20.' });
    }
  }

  let normalizedLicenseType = null;
  if (requiredLicenseType) {
    if (!SELECTABLE_LICENSE_TYPES.includes(requiredLicenseType)) {
      return res.status(400).json({ message: 'Invalid driver type selection.' });
    }
    // The payload is replayed from sessionStorage after SSO, so a stale form
    // must not be able to set a restriction the admin has since switched off.
    normalizedLicenseType = (await isDriverTypeSelectionEnabled()) ? requiredLicenseType : null;
  }

  // The traveller form already blocks this client-side (date-input `min` + a toast
  // check), but that's bypassable via a direct API call or a stale auto-submit
  // payload replayed after login — the server is the actual gate.
  const todayUtc = new Date();
  todayUtc.setUTCHours(0, 0, 0, 0);
  if (startDate < todayUtc) {
    return res.status(400).json({ message: 'Start date cannot be in the past.' });
  }

  const normalizedAdults = normalizeNumber(adults, 0);
  if (!Number.isFinite(normalizedAdults) || normalizedAdults < 1) {
    return res.status(400).json({ message: 'Number of adults must be at least 1.' });
  }

  const normalizedChildren = Math.max(0, normalizeNumber(children, 0));

  const trimmedStart = startLocation.trim();
  const trimmedEnd = endLocation.trim();
  const trimmedMessage = message.trim();
  const trimmedCountry = country.trim();

  if (!trimmedStart || !trimmedEnd || !trimmedMessage || !trimmedCountry) {
    return res.status(400).json({ message: 'All fields are required.' });
  }

  if (trimmedMessage.length > 2000) {
    return res.status(400).json({ message: 'Itinerary details must be 2000 characters or fewer.' });
  }

  try {
    const brief = new TourBrief({
      traveler: req.user.id,
      startDate,
      endDate,
      startLocation: trimmedStart,
      endLocation: trimmedEnd,
      adults: normalizedAdults,
      children: normalizedChildren,
      message: trimmedMessage,
      country: trimmedCountry,
      maxOffers: normalizedMaxOffers,
      requiredLicenseType: normalizedLicenseType,
      // Anything other than a supported translation (including 'en') is stored as null.
      language: BRIEF_LANGUAGES.includes(language) ? language : null,
      status: 'open',
    });

    await brief.save();
    // Posting from a translated page also sets the language their emails use.
    if (brief.language) {
      User.updateOne({ _id: req.user.id }, { $set: { language: brief.language } }).catch(() => {});
    }
    await brief.populate('traveler', 'id name country');
    const plainBrief = toPlainBrief(brief, req.user.id);
    // Notification goes to drivers, not the traveller — build it from the
    // no-owner (sanitized) view so the email doesn't leak contact details
    // that the open-briefs board itself already hides.
    notifyApprovedDriversOfBrief(toPlainBrief(brief, null));
    // Same ID as the browser pixel's Lead event, so Reddit counts it once.
    sendRedditLead({ req, conversionId: brief._id, userId: req.user.id });

    // Tell the traveller their request is out and what to expect, so the first
    // email they get from us is not an offer from a driver they have never heard of.
    User.findById(req.user.id)
      .select('name email')
      .lean()
      .then((traveler) =>
        traveler?.email
          ? sendQuoteRequestReceivedEmail({
              traveler: { name: traveler.name, email: traveler.email },
              brief: plainBrief,
              preferencesUrl: buildEmailPreferencesUrl(traveler._id),
            })
          : null
      )
      .catch((error) => console.warn('Quote request confirmation email failed:', error));

    return res.status(201).json({ brief: plainBrief });
  } catch (error) {
    console.error('Create brief error:', error);
    // A Mongoose ValidationError here means bad input slipped past the checks above
    // (e.g. a field length changed on one side and not the other) — worth surfacing
    // the real reason to the traveller instead of a generic "try again" 500.
    if (error.name === 'ValidationError') {
      const firstMessage = Object.values(error.errors)[0]?.message || 'Please check your itinerary details and try again.';
      return res.status(400).json({ message: firstMessage });
    }
    return res.status(500).json({ message: 'Unable to save your tour brief right now.' });
  }
};

/**
 * "Post this request again" from the offers-expired email: the same trip goes
 * back to drivers as a fresh request, and the old one is closed so the traveller
 * is not left with two. Returns the new request, or throws an Error with a
 * `code` the caller can show (PAST_DATES, ALREADY_REPOSTED, NOT_OPEN).
 */
export const repostBrief = async (briefId) => {
  const original = await TourBrief.findById(briefId);
  if (!original) {
    throw Object.assign(new Error('Request not found.'), { code: 'NOT_FOUND' });
  }
  if (original.followUp?.repostedTo) {
    throw Object.assign(new Error('This request was already posted again.'), { code: 'ALREADY_REPOSTED' });
  }
  if (original.status === 'booked') {
    throw Object.assign(new Error('This request already has a booking.'), { code: 'NOT_OPEN' });
  }
  const todayUtc = new Date();
  todayUtc.setUTCHours(0, 0, 0, 0);
  if (original.startDate < todayUtc) {
    throw Object.assign(new Error('The start date of this request has passed.'), { code: 'PAST_DATES' });
  }

  const brief = new TourBrief({
    traveler: original.traveler,
    startDate: original.startDate,
    endDate: original.endDate,
    startLocation: original.startLocation,
    endLocation: original.endLocation,
    adults: original.adults,
    children: original.children,
    message: original.message,
    country: original.country,
    maxOffers: original.maxOffers,
    // Same rule as a new request: a restriction the admin has since switched off is dropped.
    requiredLicenseType: (await isDriverTypeSelectionEnabled()) ? original.requiredLicenseType : null,
    language: original.language ?? null,
    status: 'open',
  });
  await brief.save();

  original.status = 'closed';
  original.set('followUp.repostedTo', brief._id);
  await original.save();

  await brief.populate('traveler', 'id name country');
  notifyApprovedDriversOfBrief(toPlainBrief(brief, null));
  return brief;
};

export const listTravelerBriefs = async (req, res) => {
  if (req.user.role !== USER_ROLES.GUEST) {
    return res.status(403).json({ message: 'Only travellers can view their tour briefs.' });
  }

  try {
    const briefs = await TourBrief.find({ traveler: req.user.id })
      .sort({ createdAt: -1 })
      .limit(100);

    return res.json({
      briefs: briefs.map((brief) => toPlainBrief(brief, req.user.id)),
    });
  } catch (error) {
    console.error('List traveler briefs error:', error);
    return res.status(500).json({ message: 'Unable to load your tour briefs.' });
  }
};

// Traveller app: every offer on one of the traveller's own requests, so they
// can compare them side by side. Offer details come from the chat message.
export const listBriefOffers = async (req, res) => {
  if (req.user.role !== USER_ROLES.GUEST) {
    return res.status(403).json({ message: 'Only travellers can view offers on their requests.' });
  }
  const { briefId } = req.params;
  if (!isValidObjectId(briefId)) {
    return res.status(400).json({ message: 'Invalid brief identifier.' });
  }

  try {
    const brief = await TourBrief.findById(briefId);
    if (!brief || brief.traveler?.toString() !== req.user.id) {
      return res.status(404).json({ message: 'Request not found.' });
    }

    const responses = Array.isArray(brief.responses) ? brief.responses : [];
    const messageIds = responses.map((r) => r.message).filter(Boolean);
    const driverIds = [...new Set(responses.map((r) => r.driver?.toString()).filter(Boolean))].map(
      (id) => new mongoose.Types.ObjectId(id)
    );

    const [messages, drivers, stats] = await Promise.all([
      ChatMessage.find({ _id: { $in: messageIds } })
        .populate('offer.vehicle', 'id model year seats pricePerDay images')
        .lean(),
      User.find({ _id: { $in: driverIds } }).select('name profilePhoto licenseType experienceYears').lean(),
      driverIds.length
        ? Review.aggregate([
            { $match: { driver: { $in: driverIds }, status: REVIEW_STATUS.APPROVED } },
            { $group: { _id: '$driver', averageRating: { $avg: '$rating' }, reviewCount: { $sum: 1 } } },
          ])
        : [],
    ]);

    const messageMap = new Map(messages.map((m) => [m._id.toString(), m]));
    const driverMap = new Map(drivers.map((d) => [d._id.toString(), d]));
    const statsMap = new Map(stats.map((e) => [e._id.toString(), e]));
    const now = Date.now();

    const offers = responses
      .map((response) => {
        const message = messageMap.get(response.message?.toString());
        const offer = message?.offer;
        if (!offer) return null;
        const driverId = response.driver?.toString();
        const driver = driverMap.get(driverId) || {};
        const stat = statsMap.get(driverId);
        const vehicle = offer.vehicle && typeof offer.vehicle === 'object' ? offer.vehicle : null;
        const expired =
          offer.status === 'pending' && offer.expiresAt && new Date(offer.expiresAt).getTime() < now;
        return {
          messageId: message._id.toString(),
          conversationId: response.conversation?.toString() || message.conversation?.toString() || null,
          sentAt: response.createdAt || message.createdAt,
          note: response.note || '',
          driver: {
            id: driverId,
            name: driver.name || 'Driver',
            profilePhoto: driver.profilePhoto ? buildAssetUrl(driver.profilePhoto, req) : null,
            licenseType: driver.licenseType || null,
            experienceYears: driver.experienceYears ?? null,
            reviewScore: stat?.averageRating ? Math.round(Math.min(5, stat.averageRating) * 10) / 10 : null,
            reviewCount: stat?.reviewCount || 0,
          },
          vehicle: vehicle
            ? {
                id: vehicle._id.toString(),
                model: vehicle.model,
                year: vehicle.year ?? null,
                seats: vehicle.seats ?? null,
                images: mapAssetUrls(vehicle.images || [], req),
              }
            : null,
          offer: {
            startDate: offer.startDate,
            endDate: offer.endDate,
            totalPrice: offer.totalPrice,
            totalKms: offer.totalKms,
            pricePerExtraKm: offer.pricePerExtraKm,
            currency: offer.currency || 'USD',
            status: expired ? 'expired' : offer.status,
            expiresAt: offer.expiresAt || null,
            inclusions: offer.inclusions || null,
            discount: offer.discount || null,
          },
        };
      })
      .filter(Boolean);

    return res.json({ brief: toPlainBrief(brief, req.user.id), offers });
  } catch (error) {
    console.error('List brief offers error:', error);
    return res.status(500).json({ message: 'Unable to load offers right now.' });
  }
};

export const listOpenBriefs = async (req, res) => {
  if (req.user.role !== USER_ROLES.DRIVER || req.user.driverStatus !== DRIVER_STATUS.APPROVED) {
    return res.status(403).json({ message: 'Only approved drivers can view open briefs.' });
  }

  try {
    // Once this driver has sent an offer, the brief drops off their board —
    // they continue the conversation in chat instead. Other drivers still see it.
    const briefs = await TourBrief.find({
      status: 'open',
      // The hourly expiry sweep flips these to 'closed', but guard on read too so a
      // brief whose dates have passed never shows up in the window between sweeps.
      endDate: { $gte: expiredBefore() },
      'responses.driver': { $ne: req.user.id },
      // A request that has collected all the quotes its traveller asked for is
      // full: nobody new can quote, so it leaves the board for everyone. Drivers
      // who already quoted keep their chat. Filtered in the query (not after)
      // so full requests don't use up the page limit below.
      $expr: {
        $or: [
          { $lte: [{ $ifNull: ['$maxOffers', 0] }, 0] },
          { $lt: [{ $size: { $ifNull: ['$responses', []] } }, '$maxOffers'] },
        ],
      },
    })
      .populate('traveler', 'id name country')
      .sort({ createdAt: -1 })
      .limit(100);

    // Licence-restricted briefs stay on the board so the driver can see WHY they
    // cannot quote, rather than the brief silently vanishing. Their licence is needed to
    // work that out, and is the same for every brief, so fetch it once.
    const driver = await User.findById(req.user.id).select('licenseType licenseStatus').lean();
    const viewer = {
      id: req.user.id,
      role: req.user.role,
      licenseType: driver?.licenseType || null,
      licenseStatus: driver?.licenseStatus || null,
    };

    return res.json({
      briefs: briefs.map((brief) => toPlainBrief(brief, req.user.id, viewer)),
    });
  } catch (error) {
    console.error('List open briefs error:', error);
    return res.status(500).json({ message: 'Unable to load tour briefs.' });
  }
};

const formatDateSpan = (start, end) => {
  const startLabel = new Date(start).toDateString();
  const endLabel = new Date(end).toDateString();
  return `${startLabel} - ${endLabel}`;
};

const findConversationForBrief = async ({ travelerId, driverId, vehicleId }) => {
  const existingForVehicle = await ChatConversation.findOne({
    traveler: travelerId,
    driver: driverId,
    vehicle: vehicleId,
  });
  if (existingForVehicle) {
    return existingForVehicle;
  }

  const existingGeneric = await ChatConversation.findOne({
    traveler: travelerId,
    driver: driverId,
    vehicle: null,
  });
  if (existingGeneric) {
    return existingGeneric;
  }

  const conversation = new ChatConversation({
    traveler: travelerId,
    driver: driverId,
    vehicle: vehicleId,
    createdBy: driverId,
    status: 'active',
    travelerUnreadCount: 0,
    driverUnreadCount: 0,
  });
  await conversation.save();
  return conversation;
};

// Injects the tour brief into the conversation as a "guest" message (from the
// traveller) so both parties see the original request above the driver's offer.
// Written directly rather than through createChatMessage so it does NOT bump
// unread counts, touch conversation.lastMessage, or fire a notification — the
// offer that follows is the real event. Idempotent: skips if this brief's card
// already sits in the thread. The message text is pre-sanitized, so the same
// contact-detail redaction the driver sees on the briefs board applies here too.
const ensureBriefMessage = async ({ conversation, brief }) => {
  const existing = await ChatMessage.findOne({
    conversation: conversation._id,
    type: 'brief',
    'briefRequest.brief': brief._id,
  }).select('_id');
  if (existing) {
    return;
  }

  const { sanitized } = sanitizeMessageContent(brief.message || '');
  const guestsLabel = `${brief.adults} adult${brief.adults === 1 ? '' : 's'}${
    brief.children > 0 ? `, ${brief.children} child${brief.children === 1 ? '' : 'ren'}` : ''
  }`;

  // Stamp it a second in the past so it always sorts just above the offer
  // that follows, while still landing after any earlier messages in an
  // existing conversation ("where they left the chat").
  const stamp = new Date(Date.now() - 1000);

  const message = new ChatMessage({
    conversation: conversation._id,
    sender: brief.traveler,
    senderRole: USER_ROLES.GUEST,
    type: 'brief',
    body: `Trip request: ${brief.startLocation} → ${brief.endLocation} · ${guestsLabel}`,
    briefRequest: {
      brief: brief._id,
      startLocation: brief.startLocation,
      endLocation: brief.endLocation,
      startDate: brief.startDate,
      endDate: brief.endDate,
      adults: brief.adults,
      children: brief.children,
      country: brief.country,
      message: sanitized || '',
    },
    readBy: [brief.traveler],
    createdAt: stamp,
    updatedAt: stamp,
  });
  // timestamps:false keeps our explicit createdAt instead of overwriting it.
  await message.save({ timestamps: false });
};

export const respondToBrief = async (req, res) => {
  if (req.user.role !== USER_ROLES.DRIVER || req.user.driverStatus !== DRIVER_STATUS.APPROVED) {
    return res.status(403).json({ message: 'Only approved drivers can send offers.' });
  }

  const { briefId } = req.params;
  if (!isValidObjectId(briefId)) {
    return res.status(400).json({ message: 'Invalid brief identifier.' });
  }

  const {
    vehicleId,
    totalPrice,
    totalKms,
    pricePerExtraKm,
    note = '',
    startDate: startInput,
    endDate: endInput,
    inclusions,
  } = req.body || {};

  if (!vehicleId || !isValidObjectId(vehicleId)) {
    return res.status(400).json({ message: 'Vehicle identifier is required.' });
  }

  const normalizedPrice = Number(totalPrice);
  const normalizedKms = Number(totalKms);
  const normalizedExtraKmPrice = Number(pricePerExtraKm);

  if (
    Number.isNaN(normalizedPrice) ||
    normalizedPrice <= 0 ||
    Number.isNaN(normalizedKms) ||
    normalizedKms <= 0 ||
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

  const overrideStart = parseDate(startInput);
  const overrideEnd = parseDate(endInput);
  if ((overrideStart && !overrideEnd) || (!overrideStart && overrideEnd)) {
    return res
      .status(400)
      .json({ message: 'Provide both start and end dates if you override the schedule.' });
  }

  try {
    const brief = await TourBrief.findById(briefId);
    if (!brief) {
      return res.status(404).json({ message: 'Tour brief not found or already closed.' });
    }
    if (brief.status === 'booked') {
      return res.status(409).json({ message: 'This trip has already been booked with another driver.' });
    }
    if (brief.status !== 'open') {
      return res.status(404).json({ message: 'Tour brief not found or already closed.' });
    }

    if (brief.traveler.toString() === req.user.id) {
      return res.status(400).json({ message: 'You cannot respond to your own tour brief.' });
    }

    const suspended = await checkMessagingSuspension(req.user.id);
    if (suspended) return res.status(suspended.status).json({ message: suspended.message });

    const alreadyResponded = brief.responses.some(
      (response) => response.driver?.toString?.() === req.user.id
    );
    if (alreadyResponded) {
      return res.status(409).json({ message: 'You already sent an offer for this brief.' });
    }

    // Traveller's quote cap. Checked here so a refused offer never creates a
    // conversation, and re-checked at push time below to close the race between
    // two drivers submitting at once.
    if (brief.maxOffers && brief.responses.length >= brief.maxOffers) {
      return res.status(409).json({ message: 'This traveller has reached their quotation limit.' });
    }

    // Traveller asked for a specific licence type. req.user carries no licence
    // data (authMiddleware), so load it. Only an admin-APPROVED licence counts.
    if (brief.requiredLicenseType) {
      const driver = await User.findById(req.user.id).select('licenseType licenseStatus').lean();
      const verified =
        driver?.licenseStatus === LICENSE_STATUS.APPROVED &&
        driver?.licenseType === brief.requiredLicenseType;
      if (!verified) {
        return res.status(403).json({
          message: `This traveller is only accepting quotes from verified ${brief.requiredLicenseType}s.`,
        });
      }
    }

    const vehicle = await Vehicle.findOne({
      _id: vehicleId,
      driver: req.user.id,
      status: VEHICLE_STATUS.APPROVED,
      deletedAt: null,
    }).select('id model status availability');

    if (!vehicle) {
      return res.status(404).json({ message: 'Vehicle not found in your fleet.' });
    }

    const offerStart = overrideStart || brief.startDate;
    const offerEnd = overrideEnd || brief.endDate;
    if (!offerStart || !offerEnd || offerEnd < offerStart) {
      return res.status(400).json({ message: 'Offer dates are invalid.' });
    }

    if (await hasVehicleDateConflict(vehicle, offerStart, offerEnd)) {
      return res.status(409).json({ message: VEHICLE_UNAVAILABLE_MESSAGE });
    }

    const conversation = await findConversationForBrief({
      travelerId: brief.traveler,
      driverId: req.user.id,
      vehicleId: vehicle.id,
    });

    // Drop the brief into the thread as the traveller's message, so the offer
    // that follows reads as a reply to a visible request (both parties see it).
    await ensureBriefMessage({ conversation, brief });

    const guestsLabel = `${brief.adults} adult${brief.adults === 1 ? '' : 's'}${
      brief.children > 0 ? `, ${brief.children} child${brief.children === 1 ? '' : 'ren'}` : ''
    }`;

    const summary = `Offer for your tour brief ${brief.startLocation} → ${brief.endLocation}
Dates: ${formatDateSpan(offerStart, offerEnd)}
Guests: ${guestsLabel}
Vehicle: ${vehicle.model}
Total: $${normalizedPrice.toFixed(0)} (includes ${normalizedKms} km)`;

    const message = await createChatMessage({
      conversation,
      senderId: req.user.id,
      senderRole: USER_ROLES.DRIVER,
      content: summary,
      type: 'offer',
      // The traveller's email for this offer is decided once the response is
      // recorded below (first offer on the request, or part of a later summary).
      skipNotification: true,
      offer: {
        startDate: offerStart,
        endDate: offerEnd,
        vehicle: vehicle.id,
        totalPrice: normalizedPrice,
        totalKms: normalizedKms,
        pricePerExtraKm: normalizedExtraKmPrice,
        currency: 'USD',
        expiresAt: offerExpiresAt({ startDate: offerStart }),
        inclusions: normalizeOfferInclusions(inclusions),
        brief: brief.id,
      },
    });

    let storedNote = '';
    if (note && note.trim()) {
      const { sanitized: sanitizedNote, violations, warning } = sanitizeMessageContent(note);
      if (sanitizedNote) {
        storedNote = sanitizedNote;
        message.body = `${message.body}\n\nNotes: ${sanitizedNote}`;
        if (violations.length > 0) {
          message.warning =
            message.warning ||
            warning ||
            'Contact details and direct links are hidden for safety. Share plans without phone numbers, emails, or URLs.';
          const mergedViolations = new Set([...(message.violations || []), ...violations]);
          message.violations = Array.from(mergedViolations);
        }
        await message.save();
      }
    }

    // Re-read: another driver may have filled the last slot while this offer was
    // being prepared. Cheap, and the only way to keep the cap honest.
    if (brief.maxOffers) {
      const fresh = await TourBrief.findById(briefId).select('responses maxOffers').lean();
      const count = Array.isArray(fresh?.responses) ? fresh.responses.length : 0;
      if (count >= brief.maxOffers) {
        return res.status(409).json({ message: 'This traveller has reached their quotation limit.' });
      }
    }

    brief.responses.push({
      driver: req.user.id,
      vehicle: vehicle.id,
      conversation: conversation.id,
      message: message.id,
      note: storedNote,
      createdAt: new Date(),
    });
    brief.offersCount = brief.responses.length;
    brief.lastResponseAt = new Date();
    await brief.save();

    sendOfferArrivalEmail({ brief, messageId: message._id, conversationId: conversation._id, note: storedNote });

    // Traveller app push (best effort; only travellers with the app have tokens).
    notifyUser(String(brief.traveler?._id || brief.traveler), {
      title: `New offer from ${req.user.name || 'a driver'}`,
      body: `$${Math.round(normalizedPrice)} for ${brief.startLocation} to ${brief.endLocation}. Tap to compare.`,
      data: { type: 'offer', conversationId: conversation.id.toString(), briefId: brief.id.toString() },
    });

    // Observation only — brief responses are the one way a driver reaches a new
    // traveller, so this is the blast vector worth measuring.
    observeDriverSend(req.user.id, { bodyHash: message.bodyHash });

    const populatedMessage = await ChatMessage.findById(message.id)
      .populate('sender', 'id name role')
      .populate('offer.vehicle', 'id model pricePerDay images')
      .lean();
    if (populatedMessage?.offer?.vehicle?.images) {
      populatedMessage.offer.vehicle.images = mapAssetUrls(populatedMessage.offer.vehicle.images, req);
    }

    return res.status(201).json({
      brief: toPlainBrief(brief, req.user.id),
      conversationId: conversation.id.toString(),
      message: {
        ...populatedMessage,
        id: populatedMessage._id.toString(),
        _id: undefined,
      },
    });
  } catch (error) {
    console.error('Respond to brief error:', error);
    return res.status(500).json({ message: 'Unable to send offer right now.' });
  }
};
