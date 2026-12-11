// Driver Terms & Conditions. When they change, bump DRIVER_TERMS_VERSION and the
// "Last updated" date on frontend/src/pages/DriverTermsConditions.jsx; drivers are
// told by email (services/driverTermsNoticeService.js).
export const DRIVER_TERMS_VERSION = '2026-12-11';

// The announcement email for this version goes out only when this is true
// (approved drivers, once each, in hourly batches). Off until the owner says send.
export const SEND_TERMS_UPDATE_EMAIL = false;

// Late payment charges (Driver Terms 6.8-6.10) apply to commission whose payment
// deadline falls after this moment, when the updated terms took effect:
// 11 December 2026, 00:00 Sri Lanka time. November 2026 (deadline 10 Dec) is not
// charged; December 2026 (deadline 10 Jan 2027) is the first month that can be.
export const LATE_CHARGES_EFFECTIVE_FROM = new Date('2026-12-10T18:30:00.000Z');

export const LATE_FEE_RATE = 0.5; // 50% of the unpaid commission, once, the day after the deadline
export const LATE_FEE_MIN_USD = 20; // …but at least US$20
export const LATE_INTEREST_MONTHLY_RATE = 0.05; // 5% of the unpaid commission per full month late
// Accumulated interest never exceeds the commission itself.

export default { DRIVER_TERMS_VERSION, LATE_CHARGES_EFFECTIVE_FROM, LATE_FEE_RATE, LATE_FEE_MIN_USD, LATE_INTEREST_MONTHLY_RATE };
