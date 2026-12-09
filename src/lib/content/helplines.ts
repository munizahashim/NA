/**
 * Crisis and treatment helplines.
 *
 * These numbers appear on a screen someone may open on the worst night of their
 * year, so every entry here was checked against the operating organisation or its
 * national health service in August 2026 — not recalled. Sources are recorded
 * next to each entry so the next person can re-check them.
 *
 * RULES FOR EDITING THIS FILE
 *   - Never add a number you have not verified against the operator's own site.
 *   - Never delete `FIND_A_HELPLINE_URL`. It is the fallback for every country
 *     not listed, and an unlisted country must never get a dead end.
 *   - Numbers change. Re-verify before each release.
 */

export type Helpline = {
  id: string;
  /** ISO 3166-1 alpha-2, or 'INT' for the international fallback. */
  country: string;
  countryName: string;
  name: string;
  /** Dialable string, digits and + only once stripped of spaces. */
  phone?: string;
  /** SMS shortcode or number, where the service offers one. */
  sms?: string;
  url?: string;
  description: string;
  /** True for immediate-danger lines, which sort first and render in red. */
  crisis: boolean;
  /** Where this was verified. */
  source: string;
};

export const HELPLINES: Helpline[] = [
  // ------------------------------------------------------------- United States
  {
    id: 'us-988',
    country: 'US',
    countryName: 'United States',
    name: '988 Suicide & Crisis Lifeline',
    phone: '988',
    sms: '988',
    url: 'https://988lifeline.org/',
    description:
      'Free, 24/7, confidential. Covers suicide, mental health and substance use crises. Call or text.',
    crisis: true,
    source: 'samhsa.gov/mental-health/988, 988lifeline.org',
  },
  {
    id: 'us-samhsa',
    country: 'US',
    countryName: 'United States',
    name: 'SAMHSA National Helpline',
    phone: '1-800-662-4357',
    url: 'https://www.samhsa.gov/find-help/national-helpline',
    description:
      'Free, 24/7 treatment referral and information — finds local treatment and support groups. Not a counselling line.',
    crisis: false,
    source: 'samhsa.gov',
  },

  // -------------------------------------------------------------------- Canada
  {
    id: 'ca-988',
    country: 'CA',
    countryName: 'Canada',
    name: '988 Suicide Crisis Helpline',
    phone: '988',
    sms: '988',
    url: 'https://988.ca/',
    description: 'Free, 24/7, bilingual. Call or text from anywhere in Canada.',
    crisis: true,
    source: '988.ca',
  },

  // ------------------------------------------------------------ United Kingdom
  {
    id: 'uk-samaritans',
    country: 'GB',
    countryName: 'United Kingdom',
    name: 'Samaritans',
    phone: '116 123',
    url: 'https://www.samaritans.org/',
    description: 'Free, 24/7, confidential. For anything that is troubling you, however small.',
    crisis: true,
    source: 'samaritans.org',
  },
  {
    id: 'uk-frank',
    country: 'GB',
    countryName: 'United Kingdom',
    name: 'FRANK',
    phone: '0300 123 6600',
    sms: '82111',
    url: 'https://www.talktofrank.com/',
    description: 'Confidential drugs advice, 24/7. Honest information without judgement.',
    crisis: false,
    source: 'talktofrank.com/contact-frank, nhs.uk',
  },

  // ----------------------------------------------------------------- Australia
  {
    id: 'au-lifeline',
    country: 'AU',
    countryName: 'Australia',
    name: 'Lifeline',
    phone: '13 11 14',
    sms: '0477 13 11 14',
    url: 'https://www.lifeline.org.au/',
    description: 'Free, 24/7 crisis support. Call, text or chat online.',
    crisis: true,
    source: 'lifeline.org.au',
  },
  {
    id: 'au-adh',
    country: 'AU',
    countryName: 'Australia',
    name: 'National Alcohol and Other Drug Hotline',
    phone: '1800 250 015',
    url: 'https://www.health.gov.au/our-work/drug-help',
    description:
      'Free counselling, advice and information. Connects you to the service in your state or territory.',
    crisis: false,
    source: 'health.gov.au/our-work/drug-help/how-to-find-help',
  },

  // --------------------------------------------------------------- New Zealand
  {
    id: 'nz-1737',
    country: 'NZ',
    countryName: 'New Zealand',
    name: 'Need to Talk? 1737',
    phone: '1737',
    sms: '1737',
    url: 'https://1737.org.nz/',
    description: 'Free, 24/7. Talk to a trained counsellor about anything.',
    crisis: true,
    source: '1737.org.nz',
  },
  {
    id: 'nz-adh',
    country: 'NZ',
    countryName: 'New Zealand',
    name: 'Alcohol Drug Helpline',
    phone: '0800 787 797',
    sms: '8681',
    url: 'https://alcoholdrughelp.org.nz/',
    description: 'Free, confidential, 24/7 chat with a trained counsellor about alcohol or drugs.',
    crisis: false,
    source: 'alcoholdrughelp.org.nz',
  },
];

/**
 * Fallback for every country not listed above. Never remove this — an unlisted
 * country must not be a dead end.
 */
export const FIND_A_HELPLINE_URL = 'https://findahelpline.com/';

/** Emergency services, shown alongside the country's crisis line. */
export const EMERGENCY_NUMBERS: Record<string, string> = {
  US: '911',
  CA: '911',
  GB: '999',
  AU: '000',
  NZ: '111',
  IE: '112',
};

export function helplinesFor(country: string | null): Helpline[] {
  const matched = country ? HELPLINES.filter((h) => h.country === country) : [];
  // Crisis lines first; a treatment-referral line is the wrong thing to reach for
  // when someone is in immediate danger.
  return matched.sort((a, b) => Number(b.crisis) - Number(a.crisis));
}

export function allCountries(): Array<{ code: string; name: string }> {
  const seen = new Map<string, string>();
  for (const h of HELPLINES) if (!seen.has(h.country)) seen.set(h.country, h.countryName);
  return [...seen.entries()]
    .map(([code, name]) => ({ code, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Strips formatting so the number can be handed to `tel:`. */
export function dialable(phone: string): string {
  return phone.replace(/[^\d+*#]/g, '');
}
