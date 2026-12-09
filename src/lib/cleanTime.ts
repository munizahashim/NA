import {
  addDays,
  addMonths,
  compareCivil,
  daysBetween,
  formatLong,
  toISO,
  todayCivil,
  type Civil,
} from './civilDate';
import { lastReached, milestoneToday, nextUp, type MilestoneProgress } from './milestones';

export type CleanTime = {
  /** Day 1 is the clean date itself, matching how members count. */
  days: number;
  /** Elapsed calendar breakdown: 1 year 2 months 5 days. */
  years: number;
  months: number;
  remainderDays: number;
  /** "1 year, 2 months, 5 days" */
  breakdown: string;
  /** "4 August 2026" style start date, ready to render. */
  startLabel: string;
  start: Civil;
  today: Civil;
  /** Set when the clean date is in the future — treat as not started yet. */
  future: boolean;
  justReached: MilestoneProgress | null;
  achieved: MilestoneProgress | null;
  next: MilestoneProgress | null;
  /** 0..1 progress from the last milestone to the next one. */
  progressToNext: number;
};

/**
 * Counts clean time from a calendar date.
 *
 * Day 1 = the clean date. Someone whose clean date is today has 1 day, not 0 —
 * this is the convention in meetings, and getting it wrong is the other half of
 * the "off by one" complaints about the official app.
 */
export function cleanTimeFrom(start: Civil, now: Date = new Date()): CleanTime {
  const today = todayCivil(now);
  const elapsed = daysBetween(start, today);
  const future = elapsed < 0;
  const days = future ? 0 : elapsed + 1;

  const { years, months, remainderDays } = calendarBreakdown(start, today);

  const achieved = future ? null : lastReached(start, today);
  const next = future ? null : nextUp(start, today);
  const justReached = future ? null : milestoneToday(start, today);

  return {
    days,
    years,
    months,
    remainderDays,
    breakdown: formatBreakdown(years, months, remainderDays),
    startLabel: formatLong(start),
    start,
    today,
    future,
    justReached,
    achieved,
    next,
    progressToNext: progressBetween(start, today, achieved, next),
  };
}

/**
 * Calendar-accurate years/months/days elapsed. Walks whole years then whole
 * months rather than dividing, so it never claims "12 months" instead of
 * "1 year" and never drifts on 31-day months.
 */
export function calendarBreakdown(
  start: Civil,
  today: Civil,
): { years: number; months: number; remainderDays: number } {
  if (compareCivil(today, start) < 0) return { years: 0, months: 0, remainderDays: 0 };

  let years = 0;
  while (compareCivil(addMonths(start, (years + 1) * 12), today) <= 0) years += 1;

  let months = 0;
  while (compareCivil(addMonths(start, years * 12 + months + 1), today) <= 0) months += 1;

  const anniversary = addMonths(start, years * 12 + months);
  return { years, months, remainderDays: daysBetween(anniversary, today) };
}

/**
 * Whether the calendar breakdown says anything the day count does not.
 *
 * The day count is inclusive (day 1 is the clean date) and the breakdown is
 * elapsed, so under a month they are the same unit one apart: the hero read
 * "1 day" with "0 days" directly beneath it, which looks like a counting bug
 * rather than two different measurements. Above a month the breakdown earns its
 * place — "1 month, 1 day" is not derivable at a glance from "32 days".
 */
export function breakdownAddsDetail(t: CleanTime): boolean {
  return t.years > 0 || t.months > 0;
}

function formatBreakdown(years: number, months: number, days: number): string {
  const parts: string[] = [];
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
  if (years) parts.push(plural(years, 'year'));
  if (months) parts.push(plural(months, 'month'));
  if (days || parts.length === 0) parts.push(plural(days, 'day'));
  return parts.join(', ');
}

function progressBetween(
  start: Civil,
  today: Civil,
  achieved: MilestoneProgress | null,
  next: MilestoneProgress | null,
): number {
  if (!next) return 1;
  const from = achieved ? achieved.date : start;
  const span = daysBetween(from, next.date);
  if (span <= 0) return 1;
  const done = daysBetween(from, today);
  return Math.min(1, Math.max(0, done / span));
}

/**
 * Consecutive-day check-in streak.
 *
 * Takes the set of dates the user checked in on and walks backwards from today.
 * Yesterday still counts as "alive" so the streak does not break just because
 * today's check-in has not happened yet.
 */
export function checkInStreak(checkInDates: string[], now: Date = new Date()): number {
  const set = new Set(checkInDates);
  const today = todayCivil(now);

  let cursor = set.has(toISO(today)) ? today : addDays(today, -1);
  if (!set.has(toISO(cursor))) return 0;

  let streak = 0;
  while (set.has(toISO(cursor))) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}
