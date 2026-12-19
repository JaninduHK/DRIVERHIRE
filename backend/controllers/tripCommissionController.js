// Per-trip commission: what drivers see and pay, and the admin side.
import { validationResult } from 'express-validator';
import Booking, { BOOKING_STATUS } from '../models/Booking.js';
import TripCommission, { TRIP_COMMISSION_STATUS as STATUS } from '../models/TripCommission.js';
import CommissionPayment, { COMMISSION_PAYMENT_STATUS as PAYMENT, COMMISSION_PAYMENT_SOURCE as SOURCE } from '../models/CommissionPayment.js';
import DriverCommission, { COMMISSION_STATUS } from '../models/DriverCommission.js';
import User from '../models/User.js';
import { TRIP_COMMISSION_FROM } from '../constants/tripCommission.js';
import { buildAssetUrl } from '../utils/assetUtils.js';
import * as cloudinaryService from '../services/cloudinaryService.js';
import { refreshDriverFreeze, ENFORCE_FROM } from '../services/commissionFreezeService.js';
import {
  applyTripLateCharges,
  syncTripCommissions,
  earningsUrl,
  minimumNotice,
  moneyLabel,
  roundMoney,
  totalOwed,
  tripDatesLabel,
  tripStartsAt,
} from '../services/tripCommissionService.js';
import { sendCommissionSlipRejectedEmail } from '../services/emailService.js';
import { notifyUser } from '../services/expoPushService.js';
import { getPlatformBankDetails } from './driverEarningsController.js';

const BOOKING_FIELDS = 'traveler.fullName startPoint endPoint status cancelledAt cancelledBy cancellationReason commissionAmount';
const HISTORY_LIMIT = 60;

const invalid = (req, res) => {
  const errors = validationResult(req);
  return errors.isEmpty() ? null : res.status(400).json({ errors: errors.array() });
};

/** Short reference for a payment, e.g. "P-3F9A2C". */
export const paymentRef = (id) => `P-${id.toString().slice(-6).toUpperCase()}`;

const historyLine = (action, { by = null, amount = null, note = '' } = {}) => ({ at: new Date(), by, action, amount, note });

const shapeTrip = (trip, payment = null) => ({
  id: trip._id.toString(),
  bookingId: (trip.booking?._id || trip.booking)?.toString(),
  travellerName: trip.booking?.traveler?.fullName || 'Traveller',
  route: [trip.booking?.startPoint, trip.booking?.endPoint].filter(Boolean).join(' to '),
  startDate: trip.startDate,
  endDate: trip.endDate,
  datesLabel: tripDatesLabel(trip),
  gross: trip.gross,
  amount: trip.amount,
  lateFee: trip.lateFee || 0,
  lateInterest: trip.lateInterest || 0,
  totalDue: totalOwed(trip),
  dueAt: trip.dueAt,
  overdue: trip.status === STATUS.OPEN && trip.dueAt <= new Date(),
  status: trip.status,
  paidAt: trip.paidAt || null,
  // Why the last slip was sent back.
  rejectionNote: trip.status === STATUS.OPEN && payment?.status === PAYMENT.REJECTED ? payment.note || 'Your slip was not accepted.' : '',
});

/** Unpaid months that have ended on the monthly system: { total, month: 'YYYY-MM' of the oldest }. */
const monthlyOwed = async (driverId) => {
  const rows = await DriverCommission.find({ driver: driverId, status: COMMISSION_STATUS.PENDING, commissionDue: { $gt: 0 } })
    .sort({ year: 1, month: 1 })
    .lean();
  const index = (year, month) => year * 12 + month;
  const sl = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const current = index(sl.getUTCFullYear(), sl.getUTCMonth() + 1);
  const owed = rows.filter(
    (r) => index(r.year, r.month) >= index(ENFORCE_FROM.year, ENFORCE_FROM.month) && index(r.year, r.month) < current
  );
  return {
    total: roundMoney(owed.reduce((sum, r) => sum + r.commissionDue + (r.lateFee || 0) + (r.lateInterest || 0), 0)),
    month: owed.length ? `${owed[0].year}-${String(owed[0].month).padStart(2, '0')}` : null,
  };
};

// GET /driver/commissions
export const listDriverTripCommissions = async (req, res) => {
  try {
    // Straight from the bookings, so a trip that started today shows without waiting for the hourly sweep.
    await syncTripCommissions({ driverId: req.user.id });
    await applyTripLateCharges({ driverId: req.user.id });
    const trips = await TripCommission.find({ driver: req.user.id, status: { $nin: [STATUS.WAIVED, STATUS.VOID] } })
      .sort({ startDate: -1 })
      .limit(HISTORY_LIMIT * 2)
      .populate('booking', BOOKING_FIELDS)
      .populate('payment', 'status note')
      .lean();
    const shaped = trips.map((trip) => shapeTrip(trip, trip.payment));
    const unpaid = shaped.filter((t) => t.status === STATUS.OPEN).sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt));
    return res.json({
      startsFrom: TRIP_COMMISSION_FROM,
      unpaid,
      inReview: shaped.filter((t) => t.status === STATUS.SUBMITTED),
      held: shaped.filter((t) => t.status === STATUS.HELD),
      paid: shaped.filter((t) => t.status === STATUS.PAID).slice(0, HISTORY_LIMIT),
      monthlyDue: await monthlyOwed(req.user.id),
      totalDue: roundMoney(unpaid.reduce((sum, t) => sum + t.totalDue, 0)),
      bankDetails: await getPlatformBankDetails(),
    });
  } catch (error) {
    console.error('List trip commissions error:', error);
    return res.status(500).json({ message: 'Unable to load your commission right now.' });
  }
};

const parseTripIds = (raw) => {
  let list = raw;
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw);
    } catch {
      list = raw.split(',');
    }
  }
  const ids = [...new Set((Array.isArray(list) ? list : [list]).map((id) => String(id || '').trim()))];
  return ids.length && ids.length <= 100 && ids.every((id) => /^[a-f\d]{24}$/i.test(id)) ? ids : null;
};

// POST /driver/commissions/payments  (multipart: slip, tripIds as JSON)
export const submitCommissionPayment = async (req, res) => {
  try {
    const ids = parseTripIds(req.body?.tripIds);
    if (!ids) return res.status(400).json({ message: 'Choose at least one trip to pay for.' });
    if (!req.file) return res.status(400).json({ message: 'Attach your payment slip.' });

    const driver = req.user.id;
    await syncTripCommissions({ driverId: driver });
    await applyTripLateCharges({ driverId: driver });
    const trips = await TripCommission.find({ _id: { $in: ids }, driver, status: STATUS.OPEN }).lean();
    if (trips.length !== ids.length) {
      return res.status(409).json({ message: 'One of these trips is already paid or being checked. Refresh the page and try again.' });
    }

    const slipUrl = await cloudinaryService.uploadFile(
      req.file.buffer,
      'commissions',
      cloudinaryService.generateUniqueFilename(`trip-commission-${driver}`),
      req.file.mimetype === 'application/pdf' ? 'raw' : 'image'
    );
    const payment = await CommissionPayment.create({
      driver,
      trips: ids,
      lines: trips.map((trip) => ({ trip: trip._id, amount: totalOwed(trip) })),
      amount: roundMoney(trips.reduce((sum, trip) => sum + totalOwed(trip), 0)),
      slipUrl,
    });
    const claimed = await TripCommission.updateMany(
      { _id: { $in: ids }, driver, status: STATUS.OPEN },
      { $set: { status: STATUS.SUBMITTED, payment: payment._id } }
    );
    if (claimed.modifiedCount !== ids.length) {
      // Submitted twice at the same moment: undo this one.
      await TripCommission.updateMany({ payment: payment._id, status: STATUS.SUBMITTED }, { $set: { status: STATUS.OPEN, payment: null } });
      await CommissionPayment.deleteOne({ _id: payment._id });
      return res.status(409).json({ message: 'One of these trips is already being checked. Refresh the page and try again.' });
    }
    await TripCommission.bulkWrite(
      trips.map((trip) => ({
        updateOne: {
          filter: { _id: trip._id },
          update: { $push: { history: historyLine('slip', { by: driver, amount: totalOwed(trip), note: paymentRef(payment._id) }) } },
        },
      }))
    );
    // A slip in review lifts the freeze right away.
    await refreshDriverFreeze(driver);
    return res.status(201).json({ message: 'Payment slip uploaded. We will check it and confirm.', paymentId: payment.id });
  } catch (error) {
    console.error('Submit commission payment error:', error);
    return res.status(500).json({ message: 'Unable to upload your payment slip right now.' });
  }
};

// ---------- Admin ----------

const shapeDriver = (driver) =>
  driver ? { id: driver._id.toString(), name: driver.name, email: driver.email, contactNumber: driver.contactNumber } : null;

export const shapeAdminTrip = (trip) => ({
  ...shapeTrip(trip, trip.payment),
  driver: shapeDriver(trip.driver),
  hasSlip: Boolean(trip.payment) && trip.payment.source !== SOURCE.MANUAL,
  bookingDeleted: Boolean(trip.bookingDeletedAt),
  bookingStatus: trip.booking?.status || 'deleted',
  // The booking's commission today: differs from `amount` when it changed after the slip went in.
  bookingAmount: roundMoney(trip.booking?.commissionAmount),
  cancelledAt: trip.booking?.cancelledAt || null,
  cancelledBy: trip.booking?.cancelledBy || null,
  cancellationReason: trip.booking?.cancellationReason || '',
  adminNote: trip.adminNote,
});

export const populateTrip = (query) =>
  query.populate('booking', BOOKING_FIELDS).populate('driver', 'name email contactNumber').populate('payment', 'status note source');

export const shapeAdminPayment = (payment) => {
  const lineAmount = new Map((payment.lines || []).map((line) => [line.trip?.toString(), line.amount]));
  return {
    id: payment._id.toString(),
    ref: paymentRef(payment._id),
    driver: shapeDriver(payment.driver),
    amount: payment.amount,
    status: payment.status,
    source: payment.source || SOURCE.SLIP,
    note: payment.note,
    slipUrl: payment.slipUrl ? buildAssetUrl(payment.slipUrl) : '',
    createdAt: payment.createdAt,
    reviewedAt: payment.reviewedAt,
    reviewedBy: payment.reviewedBy?.name || null,
    trips: payment.trips.filter(Boolean).map((trip) => ({
      ...shapeAdminTrip(trip),
      // What this payment covered for the trip, which may differ from what it owes now.
      paymentAmount: lineAmount.get(trip._id.toString()) ?? totalOwed(trip),
    })),
  };
};

export const populatePayment = (query) =>
  query
    .populate('driver', 'name email contactNumber')
    .populate('reviewedBy', 'name')
    .populate({ path: 'trips', populate: [{ path: 'booking', select: BOOKING_FIELDS }, { path: 'driver', select: 'name' }] });

// GET /admin/trip-commissions : what needs an admin now. Everything else is in the
// ledger and payment list (commissionLedgerController).
export const listAdminTripCommissions = async (_req, res) => {
  try {
    await syncTripCommissions();
    await applyTripLateCharges();
    const now = new Date();
    const [unsettled, payments, pending] = await Promise.all([
      populateTrip(TripCommission.find({ status: { $in: [STATUS.OPEN, STATUS.HELD] } }).sort({ dueAt: 1 })).lean(),
      populatePayment(CommissionPayment.find({ status: PAYMENT.SUBMITTED }).sort({ createdAt: 1 })).lean(),
      // The trip's dates arrived but the driver never accepted it, so nothing is being charged.
      Booking.find({ status: BOOKING_STATUS.PENDING, startDate: { $gte: TRIP_COMMISSION_FROM, $lte: new Date(now.getTime() + 86400000) } })
        .sort({ startDate: -1 })
        .limit(100)
        .select('driver traveler.fullName startDate endDate commissionAmount')
        .populate('driver', 'name email contactNumber')
        .lean(),
    ]);
    const trips = unsettled.map(shapeAdminTrip);
    return res.json({
      startsFrom: TRIP_COMMISSION_FROM,
      payments: payments.map(shapeAdminPayment),
      open: trips.filter((t) => t.status === STATUS.OPEN),
      held: trips.filter((t) => t.status === STATUS.HELD),
      neverAccepted: pending
        .filter((b) => tripStartsAt(b) <= now)
        .map((b) => ({
          bookingId: b._id.toString(),
          driver: shapeDriver(b.driver),
          travellerName: b.traveler?.fullName || 'Traveller',
          datesLabel: tripDatesLabel(b),
          amount: roundMoney(b.commissionAmount),
        })),
    });
  } catch (error) {
    console.error('List admin trip commissions error:', error);
    return res.status(500).json({ message: 'Unable to load trip commission.' });
  }
};

// PATCH /admin/commission-payments/:id  { decision: 'approve' | 'reject', note }
export const reviewCommissionPayment = async (req, res) => {
  if (invalid(req, res)) return undefined;
  try {
    const { decision } = req.body;
    const note = (req.body.note || '').trim();
    if (decision === 'reject' && !note) {
      return res.status(400).json({ message: 'Tell the driver why the slip is not accepted.' });
    }
    // Rejecting an approved slip is allowed, to undo a mistake.
    const from = decision === 'approve' ? [PAYMENT.SUBMITTED] : [PAYMENT.SUBMITTED, PAYMENT.APPROVED];
    const now = new Date();
    const before = await CommissionPayment.findById(req.params.id).select('status').lean();
    const payment = await CommissionPayment.findOneAndUpdate(
      { _id: req.params.id, status: { $in: from }, source: { $ne: SOURCE.MANUAL } },
      { $set: { status: decision === 'approve' ? PAYMENT.APPROVED : PAYMENT.REJECTED, note, reviewedAt: now, reviewedBy: req.user.id } },
      { new: true }
    );
    if (!payment) return res.status(409).json({ message: 'This slip was already reviewed. Refresh the page.' });

    await TripCommission.updateMany(
      { payment: payment._id, status: { $in: [STATUS.SUBMITTED, STATUS.PAID] } },
      { $set: decision === 'approve' ? { status: STATUS.PAID, paidAt: now } : { status: STATUS.OPEN, paidAt: null } }
    );
    const action = decision === 'approve' ? 'confirmed' : before?.status === PAYMENT.APPROVED ? 'undone' : 'rejected';
    const covered = await TripCommission.find({ payment: payment._id }).lean();
    if (covered.length) {
      await TripCommission.bulkWrite(
        covered.map((trip) => ({
          updateOne: {
            filter: { _id: trip._id },
            update: {
              $push: { history: historyLine(action, { by: req.user.id, amount: totalOwed(trip), note: [paymentRef(payment._id), note].filter(Boolean).join(': ') }) },
              // Nothing to pay for a booking an admin has deleted.
              ...(trip.bookingDeletedAt && trip.status === STATUS.OPEN ? { $set: { status: STATUS.VOID } } : {}),
            },
          },
        }))
      );
    }

    const driver = await User.findById(payment.driver).select('name email deletedAt').lean();
    const amountLabel = moneyLabel(payment.amount);
    if (driver && !driver.deletedAt) {
      notifyUser(payment.driver.toString(), {
        title: decision === 'approve' ? 'Commission payment confirmed' : 'Payment slip not accepted',
        body: decision === 'approve' ? `We received your ${amountLabel}. Thank you.` : `${note} Please upload a new slip in My Earnings.`.slice(0, 170),
        data: { type: 'commission' },
      });
      if (decision === 'reject' && driver.email) {
        // Before the freeze check, so it arrives ahead of any "frozen" email.
        await sendCommissionSlipRejectedEmail({ to: driver.email, driverName: driver.name, amountLabel, note, earningsUrl: earningsUrl() }).catch(
          (error) => console.error('Slip rejected email failed:', error.message)
        );
      }
    }
    await refreshDriverFreeze(payment.driver);
    return res.json({ message: decision === 'approve' ? 'Payment confirmed.' : 'Slip sent back to the driver.' });
  } catch (error) {
    console.error('Review commission payment error:', error);
    return res.status(500).json({ message: 'Unable to review this payment.' });
  }
};

// PATCH /admin/trip-commissions/:id  { action: 'mark-paid' | 'waive' | 'charge' | 'reopen', amount, note }
// Marking as paid needs a note saying how it was paid; it is stored as a payment of its own.
export const updateTripCommission = async (req, res) => {
  if (invalid(req, res)) return undefined;
  try {
    const trip = await TripCommission.findById(req.params.id);
    if (!trip) return res.status(404).json({ message: 'Trip commission not found.' });
    const { action, amount } = req.body;
    const now = new Date();
    const wasHeld = trip.status === STATUS.HELD;
    const note = (req.body.note || '').trim();
    const linked = trip.payment ? await CommissionPayment.findById(trip.payment) : null;
    const allowed = {
      'mark-paid': [STATUS.OPEN],
      waive: [STATUS.OPEN, STATUS.HELD],
      charge: [STATUS.HELD],
      // Slips are undone by rejecting the slip itself.
      reopen: trip.bookingDeletedAt || (trip.status === STATUS.PAID && linked && linked.source !== SOURCE.MANUAL) ? [] : [STATUS.PAID, STATUS.WAIVED],
    }[action];
    if (!allowed.includes(trip.status)) {
      return res.status(409).json({ message: 'This trip changed in the meantime. Refresh the page and try again.' });
    }

    if (action === 'mark-paid' && !note) {
      return res.status(400).json({ message: 'Add how it was paid, for example "Bank transfer, 12 January".' });
    }
    if (req.body.note !== undefined) trip.adminNote = note;
    const record = (name) => trip.history.push(historyLine(name, { by: req.user.id, amount: totalOwed(trip), note }));
    if (action === 'mark-paid') {
      // Settled without a slip: recorded as a payment, so every amount received is in one list.
      const claimed = await TripCommission.updateOne({ _id: trip._id, status: STATUS.OPEN }, { $set: { status: STATUS.PAID, paidAt: now } });
      if (!claimed.modifiedCount) return res.status(409).json({ message: 'This trip changed in the meantime. Refresh the page and try again.' });
      const payment = await CommissionPayment.create({
        driver: trip.driver,
        trips: [trip._id],
        lines: [{ trip: trip._id, amount: totalOwed(trip) }],
        amount: totalOwed(trip),
        source: SOURCE.MANUAL,
        status: PAYMENT.APPROVED,
        note,
        reviewedAt: now,
        reviewedBy: req.user.id,
      });
      Object.assign(trip, { status: STATUS.PAID, paidAt: now, payment: payment._id });
      record('marked_paid');
    } else if (action === 'waive') {
      trip.status = STATUS.WAIVED;
      record('waived');
      if (wasHeld) trip.cancellationReviewed = true;
    } else if (action === 'charge') {
      if (amount !== undefined && amount !== null) {
        if (!(amount > 0)) return res.status(400).json({ message: 'Enter an amount above zero, or waive the commission.' });
        trip.amount = roundMoney(amount);
      }
      Object.assign(trip, {
        status: STATUS.OPEN,
        amountLocked: true,
        cancellationReviewed: true,
        // The driver only learns the amount now, so they get full notice from today.
        dueAt: new Date(Math.max(trip.dueAt, minimumNotice(now))),
        requestedAt: null,
        endReminderAt: null,
        finalNoticeAt: null,
      });
      record('charged');
    } else {
      if (linked?.source === SOURCE.MANUAL) {
        Object.assign(linked, { status: PAYMENT.REJECTED, reviewedAt: now, reviewedBy: req.user.id });
        await linked.save();
      }
      trip.payment = null;
      Object.assign(trip, { status: STATUS.OPEN, paidAt: null, dueAt: new Date(Math.max(trip.dueAt, minimumNotice(now))), finalNoticeAt: null });
      record('reopened');
    }
    await trip.save();
    await refreshDriverFreeze(trip.driver);
    return res.json({ message: 'Commission updated.' });
  } catch (error) {
    console.error('Update trip commission error:', error);
    return res.status(500).json({ message: 'Unable to update this commission.' });
  }
};
