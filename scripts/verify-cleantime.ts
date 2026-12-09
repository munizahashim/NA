/**
 * Correctness harness for the clean-time engine.
 *
 * Run: npm run verify:cleantime
 *
 * The headline claim of this app is that it counts clean time correctly where
 * the official app does not, so that claim gets checked rather than asserted.
 * Each case is also run through the naive `elapsedMs / 86400000` method to show
 * where that method drifts.
 *
 * Executed under several TZs by the npm script, including a southern-hemisphere
 * zone and a half-hour offset zone.
 */

import { addDays, daysBetween, fromISO, toISO, type Civil } from '../src/lib/civilDate';
import { calendarBreakdown, checkInStreak, cleanTimeFrom } from '../src/lib/cleanTime';
import { milestoneDate, MILESTONES } from '../src/lib/milestones';

let failures = 0;
let checks = 0;

function ok(name: string, actual: unknown, expected: unknown) {
  checks += 1;
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) {
    failures += 1;
    console.log(`  FAIL  ${name}\n        expected ${e}\n        actual   ${a}`);
  }
}

const civil = (iso: string): Civil => {
  const c = fromISO(iso);
  if (!c) throw new Error(`bad test date ${iso}`);
  return c;
};

/** The buggy method: subtract timestamps, divide by 24h. */
function naiveDays(startISO: string, now: Date): number {
  const start = new Date(startISO); // parsed as midnight UTC — part of the bug
  return Math.floor((now.getTime() - start.getTime()) / 86_400_000) + 1;
}

/** Local noon on a civil date, so tests are not sitting on a midnight edge. */
function localNoon(iso: string): Date {
  const c = civil(iso);
  return new Date(c.y, c.m - 1, c.d, 12, 0, 0, 0);
}

console.log(`\nTZ = ${process.env.TZ ?? '(system default)'}`);

// ---------------------------------------------------------------- day counting

console.log('\ncounting');

ok('clean date today is day 1', cleanTimeFrom(civil('2026-08-04'), localNoon('2026-08-04')).days, 1);
ok('day after is day 2', cleanTimeFrom(civil('2026-08-04'), localNoon('2026-08-05')).days, 2);
ok(
  'future clean date reports 0 and flags future',
  (() => {
    const ct = cleanTimeFrom(civil('2026-09-01'), localNoon('2026-08-04'));
    return [ct.days, ct.future];
  })(),
  [0, true],
);

// Count is stable no matter what time of day it is asked. This is the property
// the naive method loses.
{
  const start = civil('2025-01-15');
  const counts = [0, 1, 6, 12, 18, 23].map(
    (hour) => cleanTimeFrom(start, new Date(2026, 7, 4, hour, 30)).days,
  );
  ok('count does not change with time of day', new Set(counts).size, 1);
}

// ------------------------------------------------------------------------- DST

console.log('\nDST boundaries');

// US spring forward 2026: 8 March (23-hour local day).
// US fall back 2026: 1 November (25-hour local day).
for (const [name, from, to] of [
  ['spans spring forward', '2026-03-01', '2026-03-15'],
  ['spans fall back', '2026-10-25', '2026-11-08'],
  ['spans both', '2026-02-01', '2026-12-01'],
  ['spans several years', '2020-06-01', '2026-08-04'],
] as const) {
  const start = civil(from);
  const now = localNoon(to);
  const expected = daysBetween(start, civil(to)) + 1;
  ok(name, cleanTimeFrom(start, now).days, expected);

  const naive = naiveDays(from, now);
  if (naive !== expected) {
    console.log(`        (naive method gives ${naive}, off by ${naive - expected})`);
  }
}

// ------------------------------------------------------- calendar breakdown

console.log('\ncalendar breakdown');

ok('exact one year', calendarBreakdown(civil('2025-08-04'), civil('2026-08-04')), {
  years: 1,
  months: 0,
  remainderDays: 0,
});
ok('one year two months five days', calendarBreakdown(civil('2025-06-01'), civil('2026-08-06')), {
  years: 1,
  months: 2,
  remainderDays: 5,
});
ok('never reports 12 months', calendarBreakdown(civil('2025-01-01'), civil('2026-01-01')), {
  years: 1,
  months: 0,
  remainderDays: 0,
});
ok('day before anniversary', calendarBreakdown(civil('2025-08-04'), civil('2026-08-03')), {
  years: 0,
  months: 11,
  remainderDays: 30,
});
ok(
  'breakdown string',
  cleanTimeFrom(civil('2025-06-01'), localNoon('2026-08-06')).breakdown,
  '1 year, 2 months, 5 days',
);

// ------------------------------------------------------------ month clamping

console.log('\nmonth-end clamping and leap years');

ok(
  '6 months from 31 Aug clamps to 28 Feb',
  toISO(milestoneDate(civil('2025-08-31'), MILESTONES.find((m) => m.id === 'month-6')!)),
  '2026-02-28',
);
ok(
  '6 months from 31 Aug 2023 clamps to 29 Feb (leap)',
  toISO(milestoneDate(civil('2023-08-31'), MILESTONES.find((m) => m.id === 'month-6')!)),
  '2024-02-29',
);
ok(
  '1 year from 29 Feb clamps to 28 Feb',
  toISO(milestoneDate(civil('2024-02-29'), MILESTONES.find((m) => m.id === 'year-1')!)),
  '2025-02-28',
);
ok('leap day exists', toISO(addDays(civil('2024-02-28'), 1)), '2024-02-29');
ok('non-leap skips', toISO(addDays(civil('2025-02-28'), 1)), '2025-03-01');

// --------------------------------------------------------------- milestones

console.log('\nmilestones');

ok(
  '30-day milestone lands 29 days after clean date',
  toISO(milestoneDate(civil('2026-01-01'), MILESTONES.find((m) => m.id === 'day-30')!)),
  '2026-01-30',
);
ok(
  'day 30 count equals 30 on that date',
  cleanTimeFrom(civil('2026-01-01'), localNoon('2026-01-30')).days,
  30,
);
ok(
  'milestone fires on the right day',
  cleanTimeFrom(civil('2026-01-01'), localNoon('2026-01-30')).justReached?.milestone.id,
  'day-30',
);
ok(
  'no milestone on an ordinary day',
  cleanTimeFrom(civil('2026-01-01'), localNoon('2026-01-31')).justReached,
  null,
);
ok(
  'next milestone after 30 days is 60 days',
  cleanTimeFrom(civil('2026-01-01'), localNoon('2026-01-30')).next?.milestone.id,
  'day-60',
);
{
  const ct = cleanTimeFrom(civil('2026-01-01'), localNoon('2026-01-30'));
  ok('progress resets at a milestone', ct.progressToNext, 0);
}

// ------------------------------------------------------------------ streaks

console.log('\ncheck-in streak');

const today = civil('2026-08-04');
const iso = (n: number) => toISO(addDays(today, n));

ok('empty history', checkInStreak([], localNoon('2026-08-04')), 0);
ok('today only', checkInStreak([iso(0)], localNoon('2026-08-04')), 1);
ok('three in a row ending today', checkInStreak([iso(0), iso(-1), iso(-2)], localNoon('2026-08-04')), 3);
ok(
  'yesterday keeps the streak alive before today check-in',
  checkInStreak([iso(-1), iso(-2)], localNoon('2026-08-04')),
  2,
);
ok('a two-day gap breaks it', checkInStreak([iso(-2), iso(-3)], localNoon('2026-08-04')), 0);
ok('duplicates do not inflate', checkInStreak([iso(0), iso(0), iso(-1)], localNoon('2026-08-04')), 2);
ok(
  'streak survives a DST change',
  checkInStreak(
    Array.from({ length: 5 }, (_, i) => toISO(addDays(civil('2026-11-01'), -i))),
    localNoon('2026-11-01'),
  ),
  5,
);

// ------------------------------------------------------------------- report

console.log(
  `\n${failures === 0 ? 'PASS' : 'FAIL'} — ${checks - failures}/${checks} checks in ${
    process.env.TZ ?? 'system'
  }\n`,
);
if (failures > 0) process.exitCode = 1;
