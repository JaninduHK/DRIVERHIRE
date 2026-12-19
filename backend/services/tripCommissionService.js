// Per-trip commission.
//
// A confirmed trip starting on or after TRIP_COMMISSION_FROM gets a TripCommission
// record on its first day. Payment is due by the end of the 3rd day after the trip
// ends (Sri Lanka time). Messages: request at 6 pm on the first day, reminder at
// 6 pm on the last day, final notice at 9 am on the due date. Unpaid trips then
// freeze the account (services/commissionFreezeService.js, whose hourly sweep runs
// everything here) and collect late charges. An uploaded slip pauses all of it
// until an admin reviews it.
//
// Cancelling a trip after it has started does not clear its commission: the record
// is held until an admin decides.
import Booking, { BOOKING_STATUS } from '../models/Booking.js';
import TripCommission, { TRIP_COMMISSION_STATUS as STATUS } from '../models/TripCommission.js';
import User, { USER_ROLES, DRIVER_STATUS } from '../models/User.js';
import { TRIP_COMMISSION_FROM, TRIP_COMMISSION_DUE_DAYS, isTripCommissionBooking } from '../constants/tripCommission.js';
import { lateCharges } from '../utils/lateCharges.js';
import buildAppUrl from '../utils/url.js';
import { sendTripCommissionEmail } from './emailService.js';
import { notifyUser } from './expoPushService.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const SL_OFFSET_MS = 5.5 * HOUR; // Sri Lanka is UTC+5:30, no daylight saving
const EVENING = 18; // request and last-day reminder
const MORNING = 9; // final notice
const QUIET_FROM = 21; // nothing is sent between 9 pm and 9 am

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const roundMoney = (value) => Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;
export const moneyLabel = (value) => `US$${roundMoney(value).toFixed(2)}`;
export const totalOwed = (trip) => roundMoney((trip.amount || 0) + (trip.lateFee || 0) + (trip.lateInterest || 0));

/** A moment on the Sri Lanka clock, `days` after a booking date, at `hour`. Booking dates are midnight UTC. */
const slMoment = (bookingDate, { days = 0, hour = 0 } = {}) =>
  new Date(new Date(bookingDate).getTime() + days * DAY + hour * HOUR - SL_OFFSET_MS);

/** End of the Sri Lanka day that is `days` after the one `now` falls on. */
const endOfSlDay = (now, days) => {
  const sl = new Date(now.getTime() + SL_OFFSET_MS);
  return new Date(Date.UTC(sl.getUTCFullYear(), sl.getUTCMonth(), sl.getUTCDate() + days + 1) - SL_OFFSET_MS);
};

export const tripStartsAt = (booking) => slMoment(booking.startDate);
/** The moment payment becomes overdue. */
export const tripDeadline = (endDate) => slMoment(endDate, { days: TRIP_COMMISSION_DUE_DAYS + 1 });
/** The shortest notice anyone gets, used when a trip is billed or shortened late. */
export const minimumNotice = (now) => endOfSlDay(now, TRIP_COMMISSION_DUE_DAYS);

const dateParts = (date) => {
  const d = new Date(date);
  return { day: d.getUTCDate(), month: MONTHS[d.getUTCMonth()], year: d.getUTCFullYear() };
};
/** "10–12 Jan 2027" */
export const tripDatesLabel = ({ startDate, endDate }) => {
  const a = dateParts(startDate);
  const b = dateParts(endDate);
  if (a.year !== b.year) return `${a.day} ${a.month} ${a.year} – ${b.day} ${b.month} ${b.year}`;
  if (a.month !== b.month) return `${a.day} ${a.month} – ${b.day} ${b.month} ${b.year}`;
  return a.day === b.day ? `${a.day} ${a.month} ${a.year}` : `${a.day}–${b.day} ${b.month} ${b.year}`;
};
/** The last day to pay, as "15 Jan 2027". */
export const dueDayLabel = (dueAt) => {
  const p = dateParts(new Date(dueAt).getTime() + SL_OFFSET_MS - 1);
  return `${p.day} ${p.month} ${p.year}`;
};

const grossOf = (booking) =>
  roundMoney(Number.isFinite(booking.payableTotal) && booking.payableTotal > 0 ? booking.payableTotal : booking.totalPrice);

/** What the record for a booking should look like now: fields to set, or null (leave alone). */
const planFor = (booking, existing, now) => {
  // A void record starts again from scratch if its trip becomes billable.
  const voided = existing?.status === STATUS.VOID;
  const record = voided ? null : existing;
  // Paid, or a slip is being reviewed: never changed behind the admin's back.
  if (record && [STATUS.PAID, STATUS.SUBMITTED].includes(record.status)) return null;

  const started = now >= tripStartsAt(booking);
  const confirmed = booking.status === BOOKING_STATUS.CONFIRMED;
  const ended = [BOOKING_STATUS.CANCELLED, BOOKING_STATUS.REJECTED].includes(booking.status);
  const cancelledLate =
    ended && (record || booking.status === BOOKING_STATUS.CANCELLED) && booking.cancelledAt && booking.cancelledAt >= tripStartsAt(booking);

  const amount = roundMoney(booking.commissionAmount);
  if (!isTripCommissionBooking(booking) || !started || !(amount > 0) || !(confirmed || cancelledLate)) {
    return record ? { status: STATUS.VOID, lateFee: 0, lateInterest: 0, payment: null } : null;
  }

  const fields = { startDate: booking.startDate, endDate: booking.endDate, gross: grossOf(booking) };
  const due = tripDeadline(booking.endDate);
  if (!record) {
    // Billed late (accepted after the trip, or the server was down): still at least 3 days to pay.
    fields.dueAt = new Date(Math.max(due, minimumNotice(now)));
    if (voided) {
      Object.assign(fields, {
        status: STATUS.OPEN,
        amountLocked: false,
        cancellationReviewed: false,
        requestedAt: null,
        endReminderAt: null,
        finalNoticeAt: null,
      });
    }
  } else if (new Date(record.endDate).getTime() !== new Date(booking.endDate).getTime()) {
    fields.dueAt = due >= record.dueAt ? due : new Date(Math.min(record.dueAt, Math.max(due, minimumNotice(now))));
    // Extended: the last-day reminder and final notice go out again for the new dates.
    if (due > record.dueAt) Object.assign(fields, { endReminderAt: null, finalNoticeAt: null });
  }

  if (confirmed) {
    fields.amount = amount;
    if (record?.status === STATUS.HELD || record?.cancellationReviewed) {
      // The booking was reinstated: bill it as normal again.
      Object.assign(fields, { status: STATUS.OPEN, cancellationReviewed: false, amountLocked: false, dueAt: new Date(Math.max(due, minimumNotice(now))) });
    }
  } else {
    if (!record?.amountLocked) fields.amount = amount;
    if (!record || (record.status === STATUS.OPEN && !record.cancellationReviewed)) {
      Object.assign(fields, { status: STATUS.HELD, lateFee: 0, lateInterest: 0 });
    }
  }
  return fields;
};

/** The history line for a sync change, or null when nothing worth noting changed. */
const syncEvent = (record, changes, now) => {
  const amount = changes.amount ?? record?.amount ?? null;
  const event = (action, note = '') => ({ at: now, by: null, action, amount, note });
  if (!record) return event(changes.status === STATUS.HELD ? 'held' : 'billed');
  if (changes.status === STATUS.VOID) return event('voided');
  if (changes.status === STATUS.HELD) return event('held');
  if (changes.status === STATUS.OPEN) return event(record.status === STATUS.VOID ? 'billed' : 'reinstated');
  const parts = [
    changes.amount !== undefined ? `Commission ${moneyLabel(record.amount)} to ${moneyLabel(changes.amount)}` : '',
    changes.startDate || changes.endDate ? `Trip moved from ${tripDatesLabel(record)} to ${tripDatesLabel({ ...record, ...changes })}` : '',
  ].filter(Boolean);
  return parts.length ? event('changed', parts.join('. ')) : null;
};

const sameValue = (a, b) => (a instanceof Date && b instanceof Date ? new Date(a).getTime() === new Date(b).getTime() : a === b);

/** Creates and updates commission records to match the bookings. Safe to repeat. */
export const syncTripCommissions = async ({ now = new Date(), driverId = null, bookingId = null } = {}) => {
  const scope = { ...(driverId ? { driver: driverId } : {}), ...(bookingId ? { booking: bookingId } : {}) };
  const records = await TripCommission.find(scope).lean();
  const byBooking = new Map(records.map((r) => [r.booking.toString(), r]));
  const bookings = await Booking.find({
    ...(driverId ? { driver: driverId } : {}),
    ...(bookingId ? { _id: bookingId } : {}),
    // Includes trips moved back before the start date after they were billed.
    $or: [{ startDate: { $gte: TRIP_COMMISSION_FROM, $lte: new Date(now.getTime() + DAY) } }, { _id: { $in: records.map((r) => r.booking) } }],
  })
    .select('driver startDate endDate status cancelledAt totalPrice payableTotal commissionAmount')
    .lean();

  for (const booking of bookings) {
    const record = byBooking.get(booking._id.toString());
    const plan = planFor(booking, record, now);
    if (!plan) continue;
    // A slip uploaded while this runs wins: only touch records that are still unpaid.
    const editable = { status: { $nin: [STATUS.PAID, STATUS.SUBMITTED] } };
    if (record) {
      const changes = Object.fromEntries(Object.entries(plan).filter(([key, value]) => !sameValue(value, record[key])));
      if (!Object.keys(changes).length) continue;
      const event = syncEvent(record, changes, now);
      await TripCommission.updateOne({ _id: record._id, ...editable }, { $set: changes, ...(event ? { $push: { history: event } } : {}) });
    } else {
      await TripCommission.create({ ...plan, booking: booking._id, driver: booking.driver, history: [syncEvent(null, plan, now)] }).catch((error) => {
        if (error?.code !== 11000) throw error; // created by another sweep a moment ago
      });
    }
  }
};

/** Keeps late fee and interest current on every open trip. They stop growing once a slip is in. */
export const applyTripLateCharges = async ({ now = new Date(), driverId = null } = {}) => {
  const trips = await TripCommission.find({ status: STATUS.OPEN, ...(driverId ? { driver: driverId } : {}) }).lean();
  for (const trip of trips) {
    const charges = lateCharges({ due: trip.amount, deadline: trip.dueAt, at: now });
    if (charges.lateFee === trip.lateFee && charges.lateInterest === trip.lateInterest) continue;
    await TripCommission.updateOne({ _id: trip._id, status: STATUS.OPEN }, { $set: charges });
  }
};

/** Overdue trips per driver: Map driverId -> [{ key, label, due }], oldest deadline first. */
export const overdueTripsByDriver = async (now, driverIds = null) => {
  const trips = await TripCommission.find({
    status: STATUS.OPEN,
    dueAt: { $lte: now },
    ...(driverIds ? { driver: { $in: driverIds } } : {}),
  })
    .sort({ dueAt: 1 })
    .lean();
  const result = new Map();
  for (const trip of trips) {
    const id = trip.driver.toString();
    const label = `trip of ${tripDatesLabel(trip)}`;
    result.set(id, [...(result.get(id) || []), { key: label, label: `Trip of ${tripDatesLabel(trip)}`, due: totalOwed(trip) }]);
  }
  return result;
};

/** The message due for an open trip at `now`: 'request', 'end', 'final' or null. */
export const tripMessageDue = (trip, now) => {
  if (now >= trip.dueAt) return null; // overdue: the freeze emails take over
  const slHour = new Date(now.getTime() + SL_OFFSET_MS).getUTCHours();
  if (slHour < MORNING || slHour >= QUIET_FROM) return null;
  if (now >= new Date(trip.dueAt.getTime() - DAY + MORNING * HOUR)) return trip.finalNoticeAt ? null : 'final';
  // First contact is always the request, even on a one-day trip or when billed late.
  if (!trip.requestedAt) return now >= slMoment(trip.startDate, { hour: EVENING }) ? 'request' : null;
  const lastDay = trip.startDate.getTime() !== trip.endDate.getTime() && now >= slMoment(trip.endDate, { hour: EVENING });
  // Not on top of a request sent moments ago.
  return lastDay && !trip.endReminderAt && now - trip.requestedAt >= 12 * HOUR ? 'end' : null;
};

const SENT_FIELDS = {
  request: ['requestedAt'],
  end: ['endReminderAt'],
  final: ['requestedAt', 'endReminderAt', 'finalNoticeAt'],
};

export const earningsUrl = () => buildAppUrl('/portal/driver#earnings');

const pushFor = (stage, { dates, amount, due }) =>
  ({
    request: { title: `Commission due: ${amount}`, body: `For your trip of ${dates}. Pay by ${due} in My Earnings, in the app or at carwithdriver.lk.` },
    end: { title: `Reminder: ${amount} commission`, body: `Your trip of ${dates} ends today. Pay by ${due} in My Earnings, in the app or at carwithdriver.lk.` },
    final: { title: 'Last day to pay your commission', body: `${amount} for your trip of ${dates} is due today. Your account is frozen tomorrow if unpaid.` },
  })[stage];

/** Sends the request, last-day reminder and final notice that are due. Returns how many. */
export const sendTripCommissionMessages = async (now = new Date()) => {
  const trips = await TripCommission.find({ status: STATUS.OPEN, amount: { $gt: 0 }, dueAt: { $gt: now } });
  const due = trips.map((trip) => ({ trip, stage: tripMessageDue(trip, now) })).filter((entry) => entry.stage);
  if (!due.length) return 0;
  const drivers = await User.find({
    _id: { $in: due.map(({ trip }) => trip.driver) },
    role: USER_ROLES.DRIVER,
    driverStatus: DRIVER_STATUS.APPROVED,
    deletedAt: null,
  })
    .select('name email')
    .lean();
  const driverMap = new Map(drivers.map((d) => [d._id.toString(), d]));
  const bookings = await Booking.find({ _id: { $in: due.map(({ trip }) => trip.booking) } }).select('traveler.fullName').lean();
  const travellerMap = new Map(bookings.map((b) => [b._id.toString(), b.traveler?.fullName]));

  let sent = 0;
  for (const { trip, stage } of due) {
    const driver = driverMap.get(trip.driver.toString());
    if (!driver) continue;
    const labels = { dates: tripDatesLabel(trip), amount: moneyLabel(totalOwed(trip)), due: dueDayLabel(trip.dueAt) };
    try {
      // Marked first, so a crash can never send the same message twice.
      const marks = Object.fromEntries(SENT_FIELDS[stage].filter((field) => !trip[field]).map((field) => [field, now]));
      const lock = SENT_FIELDS[stage][SENT_FIELDS[stage].length - 1];
      const claimed = await TripCommission.updateOne({ _id: trip._id, status: STATUS.OPEN, [lock]: null }, { $set: marks });
      if (!claimed.modifiedCount) continue;
      notifyUser(driver._id.toString(), { ...pushFor(stage, labels), data: { type: 'commission' } });
      if (driver.email) {
        await sendTripCommissionEmail({
          to: driver.email,
          driverName: driver.name,
          travellerName: travellerMap.get(trip.booking.toString()),
          stage,
          datesLabel: labels.dates,
          grossLabel: moneyLabel(trip.gross),
          amountLabel: labels.amount,
          dueLabel: labels.due,
          earningsUrl: earningsUrl(),
        });
      }
      sent += 1;
    } catch (error) {
      console.error('Trip commission message failed for', trip.id, error.message);
    }
  }
  return sent;
};
