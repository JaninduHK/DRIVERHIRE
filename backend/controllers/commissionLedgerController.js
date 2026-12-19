// Where every booking's commission stands, every payment received, and who did what.
// The actions themselves are in tripCommissionController.
import Booking, { BOOKING_STATUS } from '../models/Booking.js';
import TripCommission, { TRIP_COMMISSION_STATUS as STATUS } from '../models/TripCommission.js';
import CommissionPayment, { COMMISSION_PAYMENT_STATUS as PAYMENT } from '../models/CommissionPayment.js';
import DriverCommission, { COMMISSION_STATUS } from '../models/DriverCommission.js';
import { TRIP_COMMISSION_FROM, isTripCommissionBooking } from '../constants/tripCommission.js';
import { applyTripLateCharges, roundMoney, syncTripCommissions, totalOwed, tripDatesLabel, tripDeadline, tripStartsAt } from '../services/tripCommissionService.js';
import { populatePayment, populateTrip, shapeAdminPayment, shapeAdminTrip } from './tripCommissionController.js';

const SL_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const ENDED = [BOOKING_STATUS.CANCELLED, BOOKING_STATUS.REJECTED];

/** [start, end) of "YYYY-MM" in UTC, shifted for Sri Lanka time when asked; null if invalid. */
const monthRange = (value, { sriLanka = false } = {}) => {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(String(value || ''));
  if (!match) return null;
  const [year, month] = [Number(match[1]), Number(match[2])];
  const shift = sriLanka ? SL_OFFSET_MS : 0;
  return { $gte: new Date(Date.UTC(year, month - 1, 1) - shift), $lt: new Date(Date.UTC(year, month, 1) - shift) };
};

/**
 * One word for where a booking's commission stands:
 * paid, submitted (slip to check), open, overdue, held, waived, upcoming (trip not started),
 * awaiting_driver (not accepted yet), not_accepted (start date passed, never accepted),
 * cancelled, none (no commission on the booking) or missing (should have been billed).
 */
const tripState = (booking, record, now) => {
  if (record && record.status !== STATUS.VOID) {
    return record.status === STATUS.OPEN && record.dueAt <= now ? 'overdue' : record.status;
  }
  if (ENDED.includes(booking.status)) return 'cancelled';
  const started = now >= tripStartsAt(booking);
  if (booking.status === BOOKING_STATUS.PENDING) return started ? 'not_accepted' : 'awaiting_driver';
  if (!(booking.commissionAmount > 0)) return 'none';
  return started ? 'missing' : 'upcoming';
};

const monthlyState = (booking, record, now) => {
  if (ENDED.includes(booking.status)) return 'cancelled';
  const ended = booking.endDate < now;
  if (booking.status === BOOKING_STATUS.PENDING) return ended ? 'not_accepted' : 'awaiting_driver';
  if (!(booking.commissionAmount > 0)) return 'none';
  if (record?.status === COMMISSION_STATUS.APPROVED) return 'paid';
  if (record?.status === COMMISSION_STATUS.SUBMITTED) return 'submitted';
  return ended ? 'open' : 'upcoming';
};

const monthKey = (driver, date) => `${driver}:${date.getUTCFullYear()}-${date.getUTCMonth() + 1}`;

/** Map bookingId -> commission state, for lists of bookings from either system. */
export const commissionStates = async (bookings) => {
  const now = new Date();
  const [trips, months] = await Promise.all([
    TripCommission.find({}).select('booking status dueAt').lean(),
    DriverCommission.find({}).select('driver year month status').lean(),
  ]);
  const tripByBooking = new Map(trips.map((t) => [t.booking.toString(), t]));
  const monthByKey = new Map(months.map((m) => [`${m.driver}:${m.year}-${m.month}`, m]));
  return new Map(
    bookings
      .filter((b) => b.startDate && b.endDate)
      .map((b) => {
        const driver = (b.driver?._id || b.driver)?.toString();
        return [
          b._id.toString(),
          isTripCommissionBooking(b) ? tripState(b, tripByBooking.get(b._id.toString()), now) : monthlyState(b, monthByKey.get(monthKey(driver, b.endDate)), now),
        ];
      })
  );
};

const HISTORY_LABELS = {
  billed: 'Commission billed',
  changed: 'Booking changed',
  held: 'On hold: trip cancelled after it started',
  reinstated: 'Booking confirmed again, commission billed',
  voided: 'No longer billable: booking postponed, cancelled or not confirmed',
  slip: 'Payment slip uploaded',
  confirmed: 'Payment confirmed',
  rejected: 'Slip sent back',
  undone: 'Confirmation undone, slip sent back',
  marked_paid: 'Marked as paid without a slip',
  waived: 'Commission waived',
  charged: 'Commission charged after cancellation',
  reopened: 'Reopened',
  booking_deleted: 'Booking deleted',
};

/** Newest first, with names instead of ids (populate 'history.by'). */
export const shapeHistory = (history = []) =>
  [...history].reverse().map((h) => ({ at: h.at, action: h.action, label: HISTORY_LABELS[h.action] || h.action, amount: h.amount, note: h.note, by: h.by?.name || null }));

/** The per-trip commission of one booking with its payments and history; null for trips on the monthly system. */
export const bookingCommissionRecord = async (booking) => {
  if (!isTripCommissionBooking(booking)) return null;
  await syncTripCommissions({ bookingId: booking._id });
  const driver = booking.driver?._id || booking.driver;
  if (driver) await applyTripLateCharges({ driverId: driver });
  const record = await populateTrip(TripCommission.findOne({ booking: booking._id })).populate('history.by', 'name').lean();
  const base = { state: tripState(booking, record, new Date()), billedFrom: booking.startDate, plannedDueAt: tripDeadline(booking.endDate) };
  if (!record) return { ...base, trip: null, payments: [], history: [] };
  const payments = await populatePayment(CommissionPayment.find({ trips: record._id }).sort({ createdAt: -1 })).lean();
  return { ...base, trip: shapeAdminTrip(record), payments: payments.map(shapeAdminPayment), history: shapeHistory(record.history) };
};

const ledgerRows = async (filter) => {
  const now = new Date();
  const [bookings, deleted] = await Promise.all([
    Booking.find({ ...filter })
      .select('driver traveler.fullName startPoint endPoint startDate endDate status totalPrice payableTotal commissionAmount')
      .populate('driver', 'name email contactNumber')
      .lean(),
    populateTrip(TripCommission.find({ ...filter, bookingDeletedAt: { $ne: null } })).lean(),
  ]);
  const records = await TripCommission.find({ booking: { $in: bookings.map((b) => b._id) } }).populate('payment', 'source').lean();
  const byBooking = new Map(records.map((r) => [r.booking.toString(), r]));

  const rows = bookings.map((booking) => {
    const record = byBooking.get(booking._id.toString());
    const live = record && record.status !== STATUS.VOID ? record : null;
    const state = tripState(booking, record, now);
    const expected = roundMoney(booking.commissionAmount);
    const settled = live && [STATUS.PAID, STATUS.SUBMITTED].includes(live.status);
    const changed = settled && !live.amountLocked && (booking.status !== BOOKING_STATUS.CONFIRMED || Math.abs(live.amount - expected) > 0.009);
    return {
      bookingId: booking._id.toString(),
      driver: booking.driver ? { id: booking.driver._id.toString(), name: booking.driver.name, email: booking.driver.email } : null,
      travellerName: booking.traveler?.fullName || 'Traveller',
      route: [booking.startPoint, booking.endPoint].filter(Boolean).join(' to '),
      startDate: booking.startDate,
      endDate: booking.endDate,
      datesLabel: tripDatesLabel(booking),
      bookingStatus: booking.status,
      gross: live ? live.gross : roundMoney(booking.payableTotal > 0 ? booking.payableTotal : booking.totalPrice),
      commission: live ? live.amount : expected,
      lateCharges: live ? roundMoney((live.lateFee || 0) + (live.lateInterest || 0)) : 0,
      total: live ? totalOwed(live) : expected,
      dueAt: live?.dueAt || null,
      paidAt: live?.paidAt || null,
      paymentSource: live?.payment?.source || null,
      state,
      // Paid, or a slip is in, for an amount the booking no longer matches.
      attention: changed ? `The booking is now ${booking.status} with a commission of US$${expected.toFixed(2)}.` : '',
    };
  });
  const orphans = deleted.map((trip) => ({
    bookingId: trip.booking?._id?.toString() || '',
    driver: trip.driver ? { id: trip.driver._id.toString(), name: trip.driver.name, email: trip.driver.email } : null,
    travellerName: 'Deleted booking',
    route: '',
    startDate: trip.startDate,
    endDate: trip.endDate,
    datesLabel: tripDatesLabel(trip),
    bookingStatus: 'deleted',
    gross: trip.gross,
    commission: trip.amount,
    lateCharges: roundMoney((trip.lateFee || 0) + (trip.lateInterest || 0)),
    total: totalOwed(trip),
    dueAt: trip.dueAt,
    paidAt: trip.paidAt,
    paymentSource: trip.payment?.source || null,
    state: trip.status === STATUS.VOID ? 'cancelled' : trip.status,
    attention: '',
  }));
  return [...rows, ...orphans].sort((a, b) => new Date(b.startDate) - new Date(a.startDate));
};

// GET /admin/commission-ledger?month=YYYY-MM  (by trip start; every trip since 2027 without it)
export const getCommissionLedger = async (req, res) => {
  try {
    const month = req.query.month ? monthRange(req.query.month) : null;
    if (req.query.month && !month) return res.status(400).json({ message: 'Choose a valid month.' });
    await syncTripCommissions();
    await applyTripLateCharges();
    const start = month && month.$gte > TRIP_COMMISSION_FROM ? month.$gte : TRIP_COMMISSION_FROM;
    return res.json({ startsFrom: TRIP_COMMISSION_FROM, rows: await ledgerRows({ startDate: { ...(month || {}), $gte: start } }) });
  } catch (error) {
    console.error('Commission ledger error:', error);
    return res.status(500).json({ message: 'Unable to load the trip list.' });
  }
};

// GET /admin/commission-payments?month=YYYY-MM  (by the day the payment came in, Sri Lanka time)
export const listCommissionPayments = async (req, res) => {
  try {
    const month = req.query.month ? monthRange(req.query.month, { sriLanka: true }) : null;
    if (req.query.month && !month) return res.status(400).json({ message: 'Choose a valid month.' });
    const payments = await populatePayment(CommissionPayment.find(month ? { createdAt: month } : {}).sort({ createdAt: -1 })).lean();
    return res.json({ payments: payments.map(shapeAdminPayment) });
  } catch (error) {
    console.error('List commission payments error:', error);
    return res.status(500).json({ message: 'Unable to load payments.' });
  }
};

// GET /admin/commission-counts : what is waiting for an admin, in both systems.
export const getCommissionCounts = async (_req, res) => {
  try {
    const [slips, held, months] = await Promise.all([
      CommissionPayment.countDocuments({ status: PAYMENT.SUBMITTED }),
      TripCommission.countDocuments({ status: STATUS.HELD }),
      DriverCommission.aggregate([
        { $match: { status: COMMISSION_STATUS.SUBMITTED } },
        { $group: { _id: { year: '$year', month: '$month' }, count: { $sum: 1 } } },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
      ]),
    ]);
    return res.json({
      tripSlips: slips,
      held,
      monthlySlips: months.map((m) => ({ month: `${m._id.year}-${String(m._id.month).padStart(2, '0')}`, count: m.count })),
    });
  } catch (error) {
    console.error('Commission counts error:', error);
    return res.status(500).json({ message: 'Unable to load payment counts.' });
  }
};

/** A driver's per-trip commission rows and payments, for their admin page. */
export const driverCommissionRecord = async (driverId) => {
  await syncTripCommissions({ driverId });
  await applyTripLateCharges({ driverId });
  const [rows, payments] = await Promise.all([
    ledgerRows({ driver: driverId, startDate: { $gte: TRIP_COMMISSION_FROM } }),
    populatePayment(CommissionPayment.find({ driver: driverId }).sort({ createdAt: -1 })).lean(),
  ]);
  return { rows, payments: payments.map(shapeAdminPayment) };
};
