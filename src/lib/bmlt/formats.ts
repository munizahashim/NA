/**
 * Meeting format handling.
 *
 * THE PROBLEM THIS SOLVES
 *
 * Every BMLT root server keeps its own format table, and the parts that vary
 * are exactly the parts you need to filter on:
 *
 *   - Format CODES differ by region. "newcomer meeting" is `NEW` on the
 *     Southeastern server but `B` on New York, Ohio and Western States.
 *   - Numeric IDS differ too. "children welcome" is id 7 on one server and 44 on
 *     another, so an id cannot be reused across servers.
 *   - `formats[]` in the API takes numeric server-local ids, and passing several
 *     ANDs them.
 *
 * What IS stable is `world_id`, the world-service format identity. Both `NEW#285`
 * and `BEG#1` carry `world_id: "BEG"`. So all user-facing filtering is expressed
 * in world ids, and each server's own table translates them at query time.
 *
 * Verified against the live tables of the Southeastern, Greater New York, Ohio
 * and Western States servers.
 */

/** A filter as the user sees it, keyed by the stable world id. */
export type FormatFilter = {
  /** BMLT `world_id`. */
  worldId: string;
  label: string;
  /**
   * `access` changes whether someone can attend at all and is surfaced first.
   * `audience` says who it is for. `content` says what happens in it.
   */
  group: 'access' | 'audience' | 'content';
};

/**
 * Filters worth offering, ordered by what matters when you are trying to get
 * into a room today rather than by alphabet.
 */
export const FORMAT_FILTERS: FormatFilter[] = [
  { worldId: 'BEG', label: 'Newcomer', group: 'access' },
  { worldId: 'OPEN', label: 'Open to anyone', group: 'access' },
  { worldId: 'CLOSED', label: 'Closed', group: 'access' },
  { worldId: 'WCHR', label: 'Wheelchair access', group: 'access' },
  { worldId: 'CW', label: 'Children welcome', group: 'access' },

  { worldId: 'W', label: 'Women', group: 'audience' },
  { worldId: 'M', label: 'Men', group: 'audience' },
  { worldId: 'GL', label: 'LGBTQ+', group: 'audience' },
  { worldId: 'Y', label: 'Young people', group: 'audience' },

  { worldId: 'STEP', label: 'Step study', group: 'content' },
  { worldId: 'TRAD', label: 'Tradition study', group: 'content' },
  { worldId: 'BT', label: 'Basic Text', group: 'content' },
  { worldId: 'LIT', label: 'Literature', group: 'content' },
  { worldId: 'DISC', label: 'Discussion', group: 'content' },
  { worldId: 'SPK', label: 'Speaker', group: 'content' },
  { worldId: 'MED', label: 'Meditation', group: 'content' },
];

export function findFilter(worldId: string): FormatFilter | undefined {
  return FORMAT_FILTERS.find((f) => f.worldId === worldId);
}

/**
 * Fallback labels for format codes, used only when a server's own table is not
 * cached yet. The server's `name_string` is always preferred — in live testing
 * it labelled 43 of 43 codes, including regional ones this table never could.
 */
const FALLBACK_LABELS: Record<string, string> = {
  O: 'Open',
  C: 'Closed',
  B: 'Beginners',
  BEG: 'Beginners',
  NEW: 'Newcomer',
  WC: 'Wheelchair accessible',
  ASL: 'American Sign Language',
  CW: 'Children welcome',
  VM: 'Virtual meeting',
  HY: 'Hybrid',
  TC: 'Temporarily closed facility',
  D: 'Discussion',
  SD: 'Speaker and discussion',
  SPK: 'Speaker',
  St: 'Step study',
  STP: 'Step study',
  BT: 'Basic Text study',
  IW: 'It Works: How and Why study',
  JFT: 'Just for Today study',
  LIT: 'Literature study',
  IP: 'Informational pamphlet',
  QA: 'Questions and answers',
  M: 'Men',
  W: 'Women',
  GL: 'LGBTQ+',
  Y: 'Young people',
  CAN: 'Candlelight',
  NS: 'Non-smoking',
  SMOK: 'Smoking permitted',
  MED: 'Meditation',
  VAR: 'Format varies',
  RF: 'Rotating format',
};

export function fallbackLabel(code: string): string {
  return FALLBACK_LABELS[code] ?? code;
}

/**
 * Codes worth showing as chips on a list row, most useful first. Everything else
 * is left for the detail screen — a row with nine chips communicates nothing.
 */
const CHIP_PRIORITY = [
  'NEW',
  'BEG',
  'B',
  'O',
  'C',
  'W',
  'M',
  'GL',
  'Y',
  'ASL',
  'WC',
  'St',
  'STP',
  'BT',
  'SPK',
  'D',
];

export function chipCodes(codes: string[], limit = 3): string[] {
  return codes
    .filter((c) => CHIP_PRIORITY.includes(c))
    .sort((a, b) => CHIP_PRIORITY.indexOf(a) - CHIP_PRIORITY.indexOf(b))
    .slice(0, limit);
}
