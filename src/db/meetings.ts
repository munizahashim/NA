import type { Bbox, FormatEntry, ServerProfile } from '../lib/bmlt/client';
import type { RootServer } from '../lib/bmlt/rootServers';
import { haversineKm, type Meeting } from '../lib/bmlt/types';
import { getDb, newId } from './index';

/**
 * Offline layer for meeting data.
 *
 * Two things are cached, for two different reasons:
 *
 *   - SERVER PROFILES, because profiling ~40 servers costs ~80 requests and the
 *     coverage boxes and format tables barely change. Without this, routing and
 *     format translation would need network access to work at all.
 *   - MEETINGS, because "where is a meeting tonight" is the question you most
 *     need answered when you have no signal, which is also when you most need a
 *     meeting. Stale results with an honest timestamp beat an empty screen.
 */

const PROFILE_TTL_MS = 14 * 24 * 60 * 60 * 1000; // a fortnight
const MEETING_TTL_MS = 7 * 24 * 60 * 60 * 1000;

// ------------------------------------------------------------ server profiles

type ProfileRow = {
  url: string;
  id: string;
  name: string;
  bbox: string | null;
  formats: string;
  fetched_at: number;
};

function rowToProfile(row: ProfileRow): ServerProfile {
  const formats = JSON.parse(row.formats) as Record<string, FormatEntry>;
  const byWorldId: Record<string, FormatEntry[]> = {};
  for (const entry of Object.values(formats)) {
    if (!entry.worldId) continue;
    (byWorldId[entry.worldId] ??= []).push(entry);
  }
  return {
    id: row.id,
    name: row.name,
    url: row.url,
    bbox: row.bbox ? (JSON.parse(row.bbox) as Bbox) : null,
    formats,
    byWorldId,
  };
}

/**
 * Bulk write, in a plain transaction rather than an exclusive one.
 *
 * `withExclusiveTransactionAsync` caused a hang here: profiles are saved in
 * batches while a search is reading `cached_meetings`, and holding an exclusive
 * lock across the batch deadlocked against that read — profiling stopped after
 * the first batch and the screen sat on "Searching meeting directories…".
 * Exclusivity buys nothing for an idempotent upsert, so it is not used.
 */
export async function saveServerProfiles(profiles: ServerProfile[]): Promise<void> {
  const db = await getDb();
  const now = Date.now();
  await db.withTransactionAsync(async () => {
    for (const p of profiles) {
      await db.runAsync(
        `INSERT INTO server_profiles (url, id, name, bbox, formats, fetched_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(url) DO UPDATE SET
           id = excluded.id, name = excluded.name, bbox = excluded.bbox,
           formats = excluded.formats, fetched_at = excluded.fetched_at`,
        p.url,
        p.id,
        p.name,
        p.bbox ? JSON.stringify(p.bbox) : null,
        JSON.stringify(p.formats),
        now,
      );
    }
  });
}

export async function loadServerProfiles(): Promise<ServerProfile[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<ProfileRow>('SELECT * FROM server_profiles');
  return rows.map(rowToProfile);
}

/** Servers we have never profiled, or profiled too long ago. */
export async function staleServers(known: RootServer[]): Promise<RootServer[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ url: string; fetched_at: number }>(
    'SELECT url, fetched_at FROM server_profiles',
  );
  const fresh = new Set(
    rows.filter((r) => Date.now() - r.fetched_at < PROFILE_TTL_MS).map((r) => r.url),
  );
  return known.filter((s) => !fresh.has(s.url));
}

// -------------------------------------------------------------- meeting cache

/** Plain transaction, for the same reason as `saveServerProfiles`. */
export async function cacheMeetings(meetings: Meeting[]): Promise<void> {
  if (meetings.length === 0) return;
  const db = await getDb();
  const now = Date.now();
  await db.withTransactionAsync(async () => {
    for (const m of meetings) {
      await db.runAsync(
        `INSERT INTO cached_meetings (key, payload, latitude, longitude, weekday, cached_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET
           payload = excluded.payload, latitude = excluded.latitude,
           longitude = excluded.longitude, weekday = excluded.weekday,
           cached_at = excluded.cached_at`,
        m.key,
        JSON.stringify(m),
        m.latitude,
        m.longitude,
        m.weekday,
        now,
      );
    }
  });
}

export type CachedSearch = {
  meetings: Meeting[];
  /** When the freshest row in the result was cached. Shown to the user. */
  cachedAt: number | null;
};

/**
 * Serves a nearby search from cache. Filtering happens in SQL where it can
 * (weekday, bounding box) and in JS where it cannot (great-circle distance,
 * format codes), which keeps the row count small before the expensive part.
 */
export async function cachedNearby(
  origin: { latitude: number; longitude: number },
  radiusKm: number,
  filters: { weekdays?: number[] } = {},
): Promise<CachedSearch> {
  const db = await getDb();

  // Rough degree box to pre-filter. 1 degree of latitude is ~111 km; longitude
  // shrinks with latitude, so the divisor is clamped to avoid blowing up near
  // the poles.
  const latPad = radiusKm / 111;
  const cosLat = Math.max(0.01, Math.cos((origin.latitude * Math.PI) / 180));
  const lonPad = radiusKm / (111 * cosLat);

  const where: string[] = [
    'cached_at > ?',
    'latitude BETWEEN ? AND ?',
    'longitude BETWEEN ? AND ?',
  ];
  const params: Array<string | number> = [
    Date.now() - MEETING_TTL_MS,
    origin.latitude - latPad,
    origin.latitude + latPad,
    origin.longitude - lonPad,
    origin.longitude + lonPad,
  ];

  const days = filters.weekdays ?? [];
  if (days.length > 0) {
    where.push(`weekday IN (${days.map(() => '?').join(',')})`);
    params.push(...days);
  }

  const rows = await db.getAllAsync<{ payload: string; cached_at: number }>(
    `SELECT payload, cached_at FROM cached_meetings WHERE ${where.join(' AND ')}`,
    ...params,
  );

  let cachedAt: number | null = null;
  const meetings = rows
    .map((r) => {
      cachedAt = cachedAt === null ? r.cached_at : Math.max(cachedAt, r.cached_at);
      return JSON.parse(r.payload) as Meeting;
    })
    .map((m) => ({
      ...m,
      distanceKm:
        m.latitude !== null && m.longitude !== null
          ? haversineKm(origin, { latitude: m.latitude, longitude: m.longitude })
          : null,
    }))
    .filter((m) => m.distanceKm !== null && m.distanceKm <= radiusKm)
    .sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));

  return { meetings, cachedAt };
}

/**
 * Looks a meeting up by key. Checks favourites first: a saved meeting is stored
 * in full and outlives the cache TTL, so it stays openable indefinitely.
 */
export async function getMeetingByKey(key: string): Promise<Meeting | null> {
  const db = await getDb();
  const fav = await db.getFirstAsync<{ payload: string }>(
    'SELECT payload FROM favourite_meetings WHERE key = ?',
    key,
  );
  if (fav) return JSON.parse(fav.payload) as Meeting;

  const cached = await db.getFirstAsync<{ payload: string }>(
    'SELECT payload FROM cached_meetings WHERE key = ?',
    key,
  );
  return cached ? (JSON.parse(cached.payload) as Meeting) : null;
}

export async function pruneMeetingCache(): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM cached_meetings WHERE cached_at < ?', Date.now() - MEETING_TTL_MS);
}

// ------------------------------------------------------------------ favourites

export async function listFavourites(): Promise<Meeting[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ payload: string }>(
    'SELECT payload FROM favourite_meetings ORDER BY added_at DESC',
  );
  return rows.map((r) => JSON.parse(r.payload) as Meeting);
}

export async function favouriteKeys(): Promise<Set<string>> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ key: string }>('SELECT key FROM favourite_meetings');
  return new Set(rows.map((r) => r.key));
}

/**
 * Saves the whole meeting, not a reference. A favourite has to survive the
 * source server going away or dropping the meeting — that is the entire point of
 * saving it.
 */
export async function addFavourite(meeting: Meeting): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO favourite_meetings (key, payload, added_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET payload = excluded.payload`,
    meeting.key,
    JSON.stringify(meeting),
    Date.now(),
  );
}

export async function removeFavourite(key: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM favourite_meetings WHERE key = ?', key);
}

export async function toggleFavourite(meeting: Meeting): Promise<boolean> {
  const keys = await favouriteKeys();
  if (keys.has(meeting.key)) {
    await removeFavourite(meeting.key);
    return false;
  }
  await addFavourite(meeting);
  return true;
}

// ------------------------------------------------------------------ attendance

export type AttendanceRecord = {
  id: string;
  day: string;
  meetingKey: string | null;
  meetingName: string;
};

export async function recordAttendance(
  day: string,
  meetingName: string,
  meetingKey: string | null = null,
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'INSERT INTO attendance (id, day, meeting_key, meeting_name, created_at) VALUES (?, ?, ?, ?, ?)',
    newId(),
    day,
    meetingKey,
    meetingName,
    Date.now(),
  );
}

export async function attendanceCount(): Promise<number> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM attendance');
  return row?.n ?? 0;
}

export async function recentAttendance(limit = 20): Promise<AttendanceRecord[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: string;
    day: string;
    meeting_key: string | null;
    meeting_name: string;
  }>('SELECT id, day, meeting_key, meeting_name FROM attendance ORDER BY day DESC, created_at DESC LIMIT ?', limit);
  return rows.map((r) => ({
    id: r.id,
    day: r.day,
    meetingKey: r.meeting_key,
    meetingName: r.meeting_name,
  }));
}

export async function deleteAttendance(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM attendance WHERE id = ?', id);
}
