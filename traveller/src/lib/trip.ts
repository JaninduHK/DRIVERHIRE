import type { Brief } from '../types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_MS = 24 * 60 * 60 * 1000;

const utcDay = (value: string) => {
  const d = new Date(value);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
};

/** Inclusive day count: 5 to 11 March is 7 days. */
export const tripDays = (start?: string | null, end?: string | null) => {
  if (!start || !end) return 0;
  const diff = Math.round((utcDay(end) - utcDay(start)) / DAY_MS);
  return Number.isFinite(diff) ? Math.max(diff + 1, 1) : 0;
};

/** "Mar 5 to 11", "Mar 30 to Apr 2", with the year only when it is not this year. */
export const shortRange = (start?: string | null, end?: string | null) => {
  if (!start) return '';
  const s = new Date(start);
  if (Number.isNaN(s.getTime())) return '';
  const e = end ? new Date(end) : s;
  const year = e.getUTCFullYear() !== new Date().getFullYear() ? `, ${e.getUTCFullYear()}` : '';
  const sm = MONTHS[s.getUTCMonth()];
  if (s.getUTCMonth() === e.getUTCMonth() && s.getUTCFullYear() === e.getUTCFullYear()) {
    return s.getUTCDate() === e.getUTCDate() ? `${sm} ${s.getUTCDate()}${year}` : `${sm} ${s.getUTCDate()} to ${e.getUTCDate()}${year}`;
  }
  return `${sm} ${s.getUTCDate()} to ${MONTHS[e.getUTCMonth()]} ${e.getUTCDate()}${year}`;
};

export const guestsLabel = (adults?: number | null, children?: number | null) => {
  const total = (adults ?? 0) + (children ?? 0);
  if (!total) return '';
  return `${total} guest${total === 1 ? '' : 's'}`;
};

export const guestsLong = (adults?: number | null, children?: number | null) => {
  const a = adults ?? 0;
  const c = children ?? 0;
  const parts = [`${a} adult${a === 1 ? '' : 's'}`];
  if (c > 0) parts.push(`${c} child${c === 1 ? '' : 'ren'}`);
  return parts.join(', ');
};

export const daysLabel = (days: number) => (days ? `${days} day${days === 1 ? '' : 's'}` : '');

// Places chosen in step 2 are written into the request message on this line,
// so the website and drivers see them too; the app reads them back for the route line.
export const PLACES_PREFIX = 'Places I want to see:';

export const placesFromMessage = (message?: string | null): string[] => {
  if (!message) return [];
  const line = message.split('\n').find((l) => l.startsWith(PLACES_PREFIX));
  if (!line) return [];
  return line
    .slice(PLACES_PREFIX.length)
    .replace(/\.$/, '')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
};

export const briefStops = (brief: Pick<Brief, 'startLocation' | 'endLocation' | 'message'>) => {
  const places = placesFromMessage(brief.message).filter(
    (p) => p.toLowerCase() !== brief.startLocation?.toLowerCase() && p.toLowerCase() !== brief.endLocation?.toLowerCase()
  );
  return [brief.startLocation, ...places, brief.endLocation].filter(Boolean) as string[];
};

export const briefTitle = (brief: Pick<Brief, 'startLocation' | 'endLocation' | 'startDate' | 'endDate'>) => {
  const days = tripDays(brief.startDate, brief.endDate);
  const end = brief.endLocation || '';
  if (days > 1) return `${days}-day trip to ${end}`;
  return `${brief.startLocation} to ${end}`;
};

export const firstName = (name?: string | null) => (name || '').trim().split(/\s+/)[0] || 'your driver';

/** YYYY-MM-DD for today + n days (local). */
export const isoInDays = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
};

export const isPast = (iso?: string | null) => Boolean(iso) && utcDay(iso!) < utcDay(new Date().toISOString());

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const isoOf = (d: Date) =>
  `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;

/** Every date of the trip, start to end inclusive (YYYY-MM-DD). Capped at 60 days. */
export const tripDates = (start?: string | null, end?: string | null): string[] => {
  if (!start || !end || end < start) return [];
  const out: string[] = [];
  const d = new Date(`${start}T00:00:00Z`);
  while (out.length < 60) {
    const iso = isoOf(d);
    if (iso > end) break;
    out.push(iso);
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
};

/** "Sat 10 Jan" */
export const dayLabel = (iso: string) => {
  const d = new Date(`${iso}T00:00:00Z`);
  return `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
};

/** Shift a YYYY-MM-DD date by n days. */
export const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return isoOf(d);
};

export const DAY_PLAN_PREFIX = 'Day by day:';

/**
 * The day plan as message lines, so drivers see it on the website and in the driver app:
 * "Day 1 (Sat 10 Jan): Arrive, drive to Negombo". Only days with text or a day off.
 */
export const dayPlanLines = (start: string, end: string, plans: Record<string, string>, daysOff: string[]) => {
  const lines = tripDates(start, end)
    .map((iso, i) => {
      const label = `Day ${i + 1} (${dayLabel(iso)})`;
      if (daysOff.includes(iso)) return `${label}: day off, no driver needed`;
      const text = (plans[iso] ?? '').trim();
      return text ? `${label}: ${text}` : null;
    })
    .filter(Boolean) as string[];
  return lines.length ? [DAY_PLAN_PREFIX, ...lines] : [];
};
