import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { checkInDays } from '../db/journal';
import { loadSettings, saveSetting, type Settings } from '../db/settings';
import { cleanTimeFrom, checkInStreak, type CleanTime } from '../lib/cleanTime';
import { fromISO, toISO, todayCivil, type Civil } from '../lib/civilDate';

/**
 * App-wide state: settings, the derived clean-time figure, and the check-in
 * streak.
 *
 * Clean time is recomputed rather than stored. It depends on today's date, so a
 * cached number would go stale at midnight — and "the count was wrong when I
 * woke up" is exactly the complaint this app exists to fix. `dayKey` is the
 * device's current civil date; when it changes, everything downstream recomputes.
 */

type AppState = {
  ready: boolean;
  settings: Settings;
  /** Null until the user sets a clean date. */
  cleanTime: CleanTime | null;
  streak: number;
  today: Civil;
  update: <K extends keyof Settings>(key: K, value: Settings[K]) => Promise<void>;
  /** Re-reads check-in days; call after writing a check-in. */
  refreshStreak: () => Promise<void>;
};

const AppContext = createContext<AppState | null>(null);

const INITIAL: Settings = {
  cleanDate: null,
  onboarded: false,
  units: 'mi',
  searchRadius: 15,
  lockJournal: false,
  checkInReminder: null,
  lastLatitude: null,
  lastLongitude: null,
};

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState<Settings>(INITIAL);
  const [checkIns, setCheckIns] = useState<string[]>([]);
  /** `YYYY-MM-DD` of the device's current day, used to invalidate at midnight. */
  const [dayKey, setDayKey] = useState(() => toISO(todayCivil()));

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [loaded, days] = await Promise.all([loadSettings(), checkInDays()]);
      if (cancelled) return;
      setSettings(loaded);
      setCheckIns(days);
      setReady(true);
    })().catch(() => setReady(true));
    return () => {
      cancelled = true;
    };
  }, []);

  // Roll over at local midnight. Checking once a minute is cheap and avoids
  // having to reason about setTimeout drift, backgrounding, or DST shifts.
  useEffect(() => {
    const tick = setInterval(() => {
      const now = toISO(todayCivil());
      setDayKey((prev) => (prev === now ? prev : now));
    }, 60_000);
    return () => clearInterval(tick);
  }, []);

  const update = useCallback(
    async <K extends keyof Settings>(key: K, value: Settings[K]) => {
      setSettings((prev) => ({ ...prev, [key]: value }));
      await saveSetting(key, value);
    },
    [],
  );

  const refreshStreak = useCallback(async () => {
    setCheckIns(await checkInDays());
  }, []);

  const value = useMemo<AppState>(() => {
    const today = fromISO(dayKey) ?? todayCivil();
    const start = settings.cleanDate ? fromISO(settings.cleanDate) : null;
    return {
      ready,
      settings,
      today,
      cleanTime: start ? cleanTimeFrom(start) : null,
      streak: checkInStreak(checkIns),
      update,
      refreshStreak,
    };
  }, [ready, settings, checkIns, dayKey, update, refreshStreak]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppState {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside <AppProvider>');
  return ctx;
}
