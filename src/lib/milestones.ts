import { addDays, addMonths, compareCivil, daysBetween, type Civil } from './civilDate';

/**
 * Recovery milestones.
 *
 * `kind` matters for the maths: day milestones are a fixed offset, month and
 * year milestones are calendar anniversaries (see `addMonths`) so a 6-month
 * date lands on the same day-of-month rather than 182 days later.
 *
 * The colour notes describe the physical keytags/medallions handed out in
 * 12-step meetings. They are here because members recognise them at a glance.
 */
export type Milestone = {
  id: string;
  label: string;
  /** Short form for the timeline. */
  short: string;
  kind: 'day' | 'month' | 'year';
  /** Days for `day`, months for `month`, years for `year`. */
  n: number;
  /** Traditional keytag colour, where there is one. */
  color?: string;
  /** Shown when the milestone is reached. Original wording. */
  note: string;
};

export const MILESTONES: Milestone[] = [
  {
    id: 'day-1',
    label: 'First day',
    short: 'Day 1',
    kind: 'day',
    n: 1,
    color: 'White',
    note: 'You showed up. Nothing else had to go right today.',
  },
  {
    id: 'day-7',
    label: 'One week',
    short: '1 wk',
    kind: 'day',
    n: 7,
    note: 'A week of decisions, not one decision. That is the whole trick.',
  },
  {
    id: 'day-14',
    label: 'Two weeks',
    short: '2 wk',
    kind: 'day',
    n: 14,
    note: 'The fog usually starts lifting around here. Be patient with your sleep.',
  },
  {
    id: 'day-30',
    label: '30 days',
    short: '30 d',
    kind: 'day',
    n: 30,
    color: 'Orange',
    note: 'A month. Long enough that people notice, short enough to still feel new.',
  },
  {
    id: 'day-60',
    label: '60 days',
    short: '60 d',
    kind: 'day',
    n: 60,
    color: 'Green',
    note: 'Two months. This is where routine starts doing the heavy lifting for you.',
  },
  {
    id: 'day-90',
    label: '90 days',
    short: '90 d',
    kind: 'day',
    n: 90,
    color: 'Red',
    note: 'Ninety days. Worth telling someone who was there at the start.',
  },
  {
    id: 'month-6',
    label: '6 months',
    short: '6 mo',
    kind: 'month',
    n: 6,
    color: 'Blue',
    note: 'Half a year. The version of you from six months ago could not picture this.',
  },
  {
    id: 'month-9',
    label: '9 months',
    short: '9 mo',
    kind: 'month',
    n: 9,
    color: 'Yellow',
    note: 'Nine months. Keep the things that got you here — especially the boring ones.',
  },
  {
    id: 'year-1',
    label: '1 year',
    short: '1 yr',
    kind: 'year',
    n: 1,
    color: 'Glow',
    note: 'One year clean. Every season, every holiday, every bad week — all of it, clean.',
  },
  {
    id: 'month-18',
    label: '18 months',
    short: '18 mo',
    kind: 'month',
    n: 18,
    color: 'Grey',
    note: 'Eighteen months. Long enough to be someone else\'s proof it is possible.',
  },
];

/** Yearly milestones past the first are generated rather than listed. */
function yearMilestone(n: number): Milestone {
  return {
    id: `year-${n}`,
    label: `${n} years`,
    short: `${n} yr`,
    kind: 'year',
    n,
    color: 'Black',
    note: `${n} years clean. Still one day at a time — that never changes, and it is not supposed to.`,
  };
}

/** The date a given milestone falls on, for a given clean date. */
export function milestoneDate(start: Civil, m: Milestone): Civil {
  switch (m.kind) {
    case 'day':
      // Day 1 IS the clean date, so the offset is n - 1.
      return addDays(start, m.n - 1);
    case 'month':
      return addMonths(start, m.n);
    case 'year':
      return addMonths(start, m.n * 12);
  }
}

/**
 * Full milestone ladder for a clean date, extended far enough past the current
 * day count that the timeline always has something ahead of it.
 */
export function ladder(start: Civil, today: Civil): Milestone[] {
  const yearsSoFar = Math.floor(daysBetween(start, today) / 365.2425);
  const upTo = Math.max(2, yearsSoFar + 2);
  const years: Milestone[] = [];
  for (let n = 2; n <= upTo; n += 1) years.push(yearMilestone(n));

  return [...MILESTONES, ...years].sort(
    (a, b) =>
      daysBetween(start, milestoneDate(start, a)) - daysBetween(start, milestoneDate(start, b)),
  );
}

export type MilestoneProgress = {
  milestone: Milestone;
  date: Civil;
  reached: boolean;
  /** Whole days until it lands. 0 when it is today. */
  daysUntil: number;
};

export function milestoneProgress(start: Civil, today: Civil): MilestoneProgress[] {
  return ladder(start, today).map((milestone) => {
    const date = milestoneDate(start, milestone);
    return {
      milestone,
      date,
      reached: compareCivil(date, today) <= 0,
      daysUntil: daysBetween(today, date),
    };
  });
}

export function lastReached(start: Civil, today: Civil): MilestoneProgress | null {
  const reached = milestoneProgress(start, today).filter((p) => p.reached);
  return reached.length ? reached[reached.length - 1] : null;
}

export function nextUp(start: Civil, today: Civil): MilestoneProgress | null {
  return milestoneProgress(start, today).find((p) => !p.reached) ?? null;
}

/** True when a milestone lands exactly today — drives the celebration banner. */
export function milestoneToday(start: Civil, today: Civil): MilestoneProgress | null {
  return milestoneProgress(start, today).find((p) => p.daysUntil === 0) ?? null;
}
