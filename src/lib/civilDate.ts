/**
 * Civil (calendar) date arithmetic.
 *
 * WHY THIS FILE EXISTS
 *
 * The official NA Meeting Search app is widely reported to miscount clean time
 * by 1-2 days. That is the classic bug from doing
 *
 *     Math.floor((Date.now() - startTimestamp) / 86_400_000)
 *
 * Two things break it:
 *
 *   1. DST. A local day is 23 or 25 hours twice a year, so dividing elapsed
 *      milliseconds by 24h drifts.
 *   2. Time-of-day. If the start date was stored with a clock time (or as a
 *      UTC-parsed "YYYY-MM-DD", which is midnight UTC), then the answer depends
 *      on what time it is right now and what side of UTC the user is on.
 *
 * The fix: never subtract timestamps. A "clean date" is a calendar date with no
 * time and no zone — the day the user says it was, in their own life. We
 * represent it as {y, m, d} and convert to an integer day number via Date.UTC,
 * which is a pure proleptic-Gregorian calculation with no DST anywhere in it.
 * Subtracting two day numbers is then exact by construction.
 */

export type Civil = { y: number; m: number; d: number };

/** `YYYY-MM-DD`. The only format we ever persist. */
export type CivilISO = string;

const MS_PER_DAY = 86_400_000;

export function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export function daysInMonth(y: number, m: number): number {
  return [31, isLeapYear(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
}

export function isValidCivil(c: Civil): boolean {
  return (
    Number.isInteger(c.y) &&
    Number.isInteger(c.m) &&
    Number.isInteger(c.d) &&
    c.m >= 1 &&
    c.m <= 12 &&
    c.d >= 1 &&
    c.d <= daysInMonth(c.y, c.m)
  );
}

export function toISO(c: Civil): CivilISO {
  const mm = String(c.m).padStart(2, '0');
  const dd = String(c.d).padStart(2, '0');
  return `${c.y}-${mm}-${dd}`;
}

/**
 * Parses `YYYY-MM-DD` by hand. Deliberately does NOT use `new Date(str)`, which
 * interprets that format as midnight UTC and is the root of the off-by-one.
 */
export function fromISO(iso: CivilISO): Civil | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return null;
  const c = { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
  return isValidCivil(c) ? c : null;
}

/**
 * Today in the device's local calendar. `getFullYear`/`getMonth`/`getDate` are
 * local-zone accessors, so this is the date on the user's wall calendar right
 * now — which is exactly what "how many days clean" means to them.
 */
export function todayCivil(now: Date = new Date()): Civil {
  return { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() };
}

/**
 * Integer day number. Uses `Date.UTC` purely as a Gregorian calendar
 * calculator: no local zone, no DST, no clock time can leak in.
 */
export function dayNumber(c: Civil): number {
  return Date.UTC(c.y, c.m - 1, c.d) / MS_PER_DAY;
}

export function fromDayNumber(n: number): Civil {
  const dt = new Date(n * MS_PER_DAY);
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
}

/** Exact whole days from `a` to `b`. Negative if `b` is before `a`. */
export function daysBetween(a: Civil, b: Civil): number {
  return dayNumber(b) - dayNumber(a);
}

export function addDays(c: Civil, n: number): Civil {
  return fromDayNumber(dayNumber(c) + n);
}

/**
 * Calendar-month arithmetic with end-of-month clamping, so "6 months after
 * Aug 31" is Feb 28/29 rather than rolling into March. Matches how people
 * actually count anniversaries.
 */
export function addMonths(c: Civil, n: number): Civil {
  const total = c.y * 12 + (c.m - 1) + n;
  const y = Math.floor(total / 12);
  const m = (total % 12) + 1;
  return { y, m, d: Math.min(c.d, daysInMonth(y, m)) };
}

export function compareCivil(a: Civil, b: Civil): number {
  return dayNumber(a) - dayNumber(b);
}

/** 0 = Sunday … 6 = Saturday, matching JS and BMLT's 1-indexed weekday - 1. */
export function weekdayOf(c: Civil): number {
  return new Date(Date.UTC(c.y, c.m - 1, c.d)).getUTCDay();
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** "August 4, 2026" — mirrors the date style na.org uses on its meditations. */
export function formatLong(c: Civil): string {
  return `${MONTHS[c.m - 1]} ${c.d}, ${c.y}`;
}

export function formatMedium(c: Civil): string {
  return `${MONTHS[c.m - 1].slice(0, 3)} ${c.d}, ${c.y}`;
}

/** Stable 1-366 index used to pick the day's reflection without any RNG. */
export function dayOfYear(c: Civil): number {
  return daysBetween({ y: c.y, m: 1, d: 1 }, c) + 1;
}
