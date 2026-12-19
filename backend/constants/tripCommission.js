// Per-trip commission (replaces monthly commission). Trips starting on or after
// this date are billed one by one; earlier trips stay on the monthly system
// (models/DriverCommission.js). Booking dates are stored as midnight UTC, so this
// is simply the calendar date 1 January 2027.
export const TRIP_COMMISSION_FROM = new Date('2027-01-01T00:00:00.000Z');

// Payment is due by the end of this many days after the trip's last day, Sri Lanka time.
export const TRIP_COMMISSION_DUE_DAYS = 3;

/** Booking filter for trips that stay on the monthly system. */
export const MONTHLY_TRIPS_FILTER = { startDate: { $lt: TRIP_COMMISSION_FROM } };

export const isTripCommissionBooking = (booking) =>
  Boolean(booking?.startDate) && new Date(booking.startDate) >= TRIP_COMMISSION_FROM;
