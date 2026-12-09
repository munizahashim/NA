import { getDb } from './index';
import { fromISO, toISO, type Civil, type CivilISO } from '../lib/civilDate';

/**
 * Typed access to the settings key/value table.
 *
 * The clean date is stored as a civil `YYYY-MM-DD` string and nothing else — no
 * timestamp, no zone. That is the whole reason the day count is stable when you
 * fly somewhere or the clocks change.
 */

export type UnitPreference = 'km' | 'mi';

export type Settings = {
  cleanDate: CivilISO | null;
  onboarded: boolean;
  /** Distance units for meeting results. */
  units: UnitPreference;
  /** Default search radius, in the user's chosen unit. */
  searchRadius: number;
  /** Require Face ID / passcode before opening the journal. */
  lockJournal: boolean;
  /** Local reminder time for the daily check-in, minutes from midnight. */
  checkInReminder: number | null;
  /** Last known coordinates, so search works before the GPS fix lands. */
  lastLatitude: number | null;
  lastLongitude: number | null;
};

const DEFAULTS: Settings = {
  cleanDate: null,
  onboarded: false,
  units: 'mi',
  searchRadius: 15,
  lockJournal: false,
  checkInReminder: null,
  lastLatitude: null,
  lastLongitude: null,
};

type Parser<K extends keyof Settings> = (raw: string) => Settings[K];

const PARSERS: { [K in keyof Settings]: Parser<K> } = {
  cleanDate: (raw) => (fromISO(raw) ? raw : null),
  onboarded: (raw) => raw === '1',
  units: (raw) => (raw === 'km' ? 'km' : 'mi'),
  searchRadius: (raw) => {
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : DEFAULTS.searchRadius;
  },
  lockJournal: (raw) => raw === '1',
  checkInReminder: (raw) => {
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 && n < 1440 ? n : null;
  },
  lastLatitude: (raw) => {
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  },
  lastLongitude: (raw) => {
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  },
};

function serialize(value: Settings[keyof Settings]): string {
  if (typeof value === 'boolean') return value ? '1' : '0';
  return String(value);
}

export async function loadSettings(): Promise<Settings> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM settings');

  const settings: Settings = { ...DEFAULTS };
  for (const { key, value } of rows) {
    if (!(key in PARSERS)) continue;
    const k = key as keyof Settings;
    // The parser map is keyed by the same union, so this assignment is sound.
    (settings[k] as unknown) = PARSERS[k](value);
  }
  return settings;
}

export async function saveSetting<K extends keyof Settings>(
  key: K,
  value: Settings[K],
): Promise<void> {
  const db = await getDb();
  if (value === null) {
    await db.runAsync('DELETE FROM settings WHERE key = ?', key);
    return;
  }
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    serialize(value),
  );
}

/*
 * Note: there is deliberately no `setCleanDate(date)` helper here.
 *
 * One existed and caused a bug: it wrote straight to this table, so
 * `AppProvider`'s state never learned about the change and every screen carried
 * on reporting "no clean date set" until the app was relaunched. Set it through
 * `useApp().update('cleanDate', toISO(date))` instead, which persists and
 * updates state together.
 */

/** Kilometres for the API, whatever unit the user prefers in the UI. */
export function radiusToKm(radius: number, units: UnitPreference): number {
  return units === 'km' ? radius : radius * 1.609344;
}

export function formatDistance(km: number, units: UnitPreference): string {
  const value = units === 'km' ? km : km / 1.609344;
  const rounded = value < 10 ? value.toFixed(1) : String(Math.round(value));
  return `${rounded} ${units}`;
}
