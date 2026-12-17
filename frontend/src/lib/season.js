// Holiday decorations (snowfall, sleigh) show from 1 December to 6 January,
// by the visitor's local date, so they switch themselves off after the season.
export const isHolidaySeason = (date = new Date()) => {
  const month = date.getMonth();
  return month === 11 || (month === 0 && date.getDate() <= 6);
};

// Client-only check: in season and the visitor hasn't asked for reduced motion.
export const holidayAnimationsOn = () =>
  typeof window !== 'undefined' &&
  isHolidaySeason() &&
  !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
