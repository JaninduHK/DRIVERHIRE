import { LATE_CHARGES_EFFECTIVE_FROM, LATE_FEE_RATE, LATE_FEE_MIN_USD, LATE_INTEREST_MONTHLY_RATE } from '../constants/driverTerms.js';

const MONTH_MS = 30 * 24 * 60 * 60 * 1000;
const round = (value) => Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;

/**
 * Late fee and interest on commission unpaid at `at` (Driver Terms section 6).
 * Nothing is charged where the deadline fell before the late-charge terms took effect.
 */
export const lateCharges = ({ due, deadline, at = new Date() }) => {
  if (!(due > 0) || at < deadline || deadline <= LATE_CHARGES_EFFECTIVE_FROM) {
    return { lateFee: 0, lateInterest: 0 };
  }
  const fullMonthsLate = Math.floor((at - deadline) / MONTH_MS);
  return {
    lateFee: round(Math.max(due * LATE_FEE_RATE, LATE_FEE_MIN_USD)),
    lateInterest: round(Math.min(due, due * LATE_INTEREST_MONTHLY_RATE * fullMonthsLate)),
  };
};

export default lateCharges;
