/**
 * Design tokens.
 *
 * Royal blue, because that is the colour people in the fellowship already
 * associate with meeting lists and keytags, and an app that looks unfamiliar on
 * a bad day is one more thing to work out. A lot of white space, one confident
 * blue that carries every action, near-black text, no decoration that isn't
 * doing a job.
 *
 * Colour is deliberately the *only* thing borrowed. The NA service symbol and
 * the words "Narcotics Anonymous" are trademarks of NA World Services and must
 * never appear here — see hard rule 1 in AGENTS.md. A shared palette is not
 * impersonation; a shared mark is, and App Review treats it that way.
 */

export type ColorScheme = 'light' | 'dark';

const light = {
  /** Page background behind cards. */
  canvas: '#F4F6FB',
  /** Card / sheet background. */
  surface: '#FFFFFF',
  /** Pressed or subtly raised surface. */
  surfaceAlt: '#EBEFF9',

  text: '#151A2B',
  textMuted: '#5A6178',
  textFaint: '#8C93A8',
  /** Text on top of `primary`. */
  onPrimary: '#FFFFFF',

  primary: '#1D3FA5',
  primaryPressed: '#16307E',
  primarySoft: '#DEE5F8',

  /**
   * Royal blue used for hero panels and the splash. Bright rather than navy, so
   * it reads as the familiar meeting-list blue; 9.8:1 against white, so the
   * clean-time number on top of it clears AA comfortably.
   */
  deep: '#1A38A0',

  border: '#DDE3F0',
  borderStrong: '#C2CCE4',

  /** Milestone / celebration accent. Warm, so it reads as reward not alert. */
  gold: '#B07B1E',
  goldSoft: '#FAF0DA',

  /** Reserved for real urgency only: the crisis tab and destructive actions. */
  danger: '#A8352C',
  dangerSoft: '#FBE9E7',

  success: '#1F7A45',
  successSoft: '#E2F3E8',

  overlay: 'rgba(12, 18, 40, 0.45)',
};

const dark: typeof light = {
  canvas: '#0A0E1A',
  surface: '#131A2B',
  surfaceAlt: '#1C2438',

  text: '#E8ECF7',
  textMuted: '#A2AAC2',
  textFaint: '#737C96',
  onPrimary: '#0A1330',

  primary: '#7B9BF0',
  primaryPressed: '#6383DB',
  primarySoft: '#1A2645',

  // Darker than the light-mode hero: at full royal-blue brightness the panel
  // glows against a near-black canvas at 3am, which is when this screen gets
  // opened most.
  deep: '#152252',

  border: '#232C44',
  borderStrong: '#33405F',

  gold: '#E0B45C',
  goldSoft: '#2A2417',

  danger: '#F08379',
  dangerSoft: '#33191C',

  success: '#5FCB8B',
  successSoft: '#122A1D',

  overlay: 'rgba(0, 0, 0, 0.6)',
};

export const palettes = { light, dark };
export type Colors = typeof light;

/** 4pt base scale. `space(3)` is the default gutter. */
export const space = (n: number) => n * 4;

export const radius = {
  sm: 8,
  md: 12,
  lg: 18,
  xl: 26,
  pill: 999,
} as const;

export const type = {
  /** Clean-time day count. Big on purpose — it is the reason people open this. */
  hero: { fontSize: 60, lineHeight: 64, fontWeight: '700' },
  title1: { fontSize: 30, lineHeight: 36, fontWeight: '700' },
  title2: { fontSize: 23, lineHeight: 29, fontWeight: '700' },
  title3: { fontSize: 19, lineHeight: 25, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  bodyMedium: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  /** Long-form reading: reflections, step prompts. Looser leading. */
  reading: { fontSize: 17, lineHeight: 28, fontWeight: '400' },
  caption: { fontSize: 14, lineHeight: 20, fontWeight: '400' },
  captionMedium: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  micro: { fontSize: 12, lineHeight: 16, fontWeight: '600' },
  /** Section eyebrows, uppercase. */
  eyebrow: { fontSize: 12, lineHeight: 16, fontWeight: '700', letterSpacing: 0.9 },
} as const;

export const shadow = {
  card: {
    shadowColor: '#0A1230',
    shadowOpacity: 0.07,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    elevation: 2,
  },
  raised: {
    shadowColor: '#0A1230',
    shadowOpacity: 0.14,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
} as const;
