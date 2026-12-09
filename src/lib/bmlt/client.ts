/**
 * BMLT client.
 *
 * Strategy — and why it differs from the official app:
 *
 * NA World Services keeps no central meeting database, so the official app can
 * only hand you a link to a regional website. The actual data lives on ~40
 * independent BMLT root servers, each covering a region.
 *
 * Querying all 40 on every search would be slow and rude, so we route. Two
 * things learned from probing the live API shape this file:
 *
 *   1. ROUTING USES `GetCoverageArea`, NOT `GetServerInfo`. `centerLatitude` is
 *      operator-configured and several servers never change it — Aotearoa New
 *      Zealand, New England, Wisconsin and Western States all report the same
 *      default point in Los Angeles. `GetCoverageArea` is derived from the
 *      server's actual meeting data and returns a real bounding box, so it is
 *      the only trustworthy signal for "does this server cover you".
 *
 *   2. `formats[]` TAKES NUMERIC, SERVER-LOCAL IDS — NOT FORMAT CODES.
 *      `formats[]=NEW` is silently ignored and returns the unfiltered set (236
 *      meetings), while `formats[]=285` correctly returns 6. Worse, both the
 *      codes and the ids differ per region: "newcomer" is `NEW` on the
 *      Southeastern server but `B` in New York and Ohio, and "children welcome"
 *      is id 7 on one server and 44 on another. The one stable identity is
 *      `world_id`, so filters are expressed in world ids and translated through
 *      each server's own format table at query time, then re-checked
 *      client-side. A silently-ignored filter is worse than no filter, because
 *      the user believes the list they are looking at.
 *
 * Failures are per-server and non-fatal: a region being down degrades coverage
 * rather than breaking search, and the caller is told which servers failed.
 */

import { BUNDLED_ROOT_SERVERS, ROOT_SERVER_DIRECTORY_URL, type RootServer } from './rootServers';
import {
  haversineKm,
  normalizeMeeting,
  type BmltRawMeeting,
  type Meeting,
  type VenueType,
} from './types';

const REQUEST_TIMEOUT_MS = 12_000;
/** How many regional servers to fan out to for one nearby search. */
const FANOUT = 4;
/** Ignore a server whose coverage box is further away than this. */
const MAX_ROUTING_DISTANCE_KM = 800;

export type LatLng = { latitude: number; longitude: number };

/** Bounding box of a server's real meeting data, from `GetCoverageArea`. */
export type Bbox = {
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
};

export type FormatEntry = {
  code: string;
  /** Server-local numeric id — the value `formats[]` actually accepts. */
  id: string;
  /** Stable world-service identity. The only thing comparable across servers. */
  worldId: string | null;
  label: string;
  description: string | null;
};

/** Everything we need to know about a server to query it well. */
export type ServerProfile = RootServer & {
  bbox: Bbox | null;
  /** code -> entry, using the server's own labels. */
  formats: Record<string, FormatEntry>;
  /**
   * worldId -> every local entry carrying it. Often more than one: the
   * Southeastern server maps both `BEG` and `NEW` to world id `BEG`.
   */
  byWorldId: Record<string, FormatEntry[]>;
};

export type SearchFilters = {
  /** 0 = Sunday … 6 = Saturday. Empty means every day. */
  weekdays?: number[];
  /**
   * BMLT `world_id`s that must all be present — e.g. `['BEG', 'WCHR']`.
   * World ids, not format codes: codes differ per region (see formats.ts).
   */
  worldIds?: string[];
  /** Empty/undefined means every venue type. */
  venues?: VenueType[];
  text?: string;
};

export type NearbySearch = SearchFilters & {
  origin: LatLng;
  radiusKm: number;
};

export type SearchOutcome = {
  meetings: Meeting[];
  sourcesQueried: string[];
  sourcesFailed: Array<{ server: string; reason: string }>;
  /**
   * Format codes the caller asked to filter on that a queried server does not
   * publish. Those servers were skipped rather than returning unfiltered
   * results, and the UI should say so.
   */
  unsupportedFilters: Array<{ server: string; worldIds: string[] }>;
};

function endpoint(root: RootServer | string): string {
  const url = typeof root === 'string' ? root : root.url;
  return `${url.replace(/\/+$/, '')}/client_interface/json/`;
}

/**
 * Optional development proxy, for running the app in a browser.
 *
 * BMLT root servers send no `Access-Control-Allow-Origin`, so a browser blocks
 * every request to them. iOS and Android have no same-origin policy and are
 * unaffected — this exists purely so the web build is reviewable with real data.
 *
 * Unset in any real build, in which case requests go straight to the server and
 * this is a no-op. `scripts/serve-web.mjs` implements the other end.
 */
const DEV_PROXY = process.env.EXPO_PUBLIC_BMLT_PROXY;

function viaProxy(url: string): string {
  return DEV_PROXY ? `${DEV_PROXY}?url=${encodeURIComponent(url)}` : url;
}

async function getJson<T>(target: string, signal?: AbortSignal): Promise<T> {
  const url = viaProxy(target);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const onOuterAbort = () => controller.abort();
  signal?.addEventListener('abort', onOuterAbort);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    if (!text.trim()) return [] as unknown as T;
    return JSON.parse(text) as T;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onOuterAbort);
  }
}

// ------------------------------------------------------------------- profiling

type RawCoverage = {
  nw_corner_latitude?: string;
  nw_corner_longitude?: string;
  se_corner_latitude?: string;
  se_corner_longitude?: string;
};

type RawFormat = {
  key_string?: string;
  name_string?: string;
  description_string?: string;
  id?: string;
  world_id?: string;
  lang?: string;
};

function parseCoverage(raw: unknown): Bbox | null {
  const first = Array.isArray(raw) ? (raw[0] as RawCoverage | undefined) : undefined;
  if (!first) return null;

  const nwLat = Number(first.nw_corner_latitude);
  const nwLon = Number(first.nw_corner_longitude);
  const seLat = Number(first.se_corner_latitude);
  const seLon = Number(first.se_corner_longitude);
  if (![nwLat, nwLon, seLat, seLon].every(Number.isFinite)) return null;

  // Normalise rather than trusting corner naming: some servers populate these
  // in an order that would otherwise produce an inverted, never-matching box.
  const bbox: Bbox = {
    minLat: Math.min(nwLat, seLat),
    maxLat: Math.max(nwLat, seLat),
    minLon: Math.min(nwLon, seLon),
    maxLon: Math.max(nwLon, seLon),
  };

  // A zero-area box means the server has no published meetings worth routing to.
  if (bbox.minLat === bbox.maxLat && bbox.minLon === bbox.maxLon) return null;
  return bbox;
}

/**
 * Fetches a server's coverage box and format table. One call per server, cached
 * by the caller — see `src/db/servers.ts`.
 */
export async function fetchServerProfile(
  server: RootServer,
  signal?: AbortSignal,
): Promise<ServerProfile> {
  const [coverage, formats] = await Promise.allSettled([
    getJson<RawCoverage[]>(`${endpoint(server)}?switcher=GetCoverageArea`, signal),
    getJson<RawFormat[]>(`${endpoint(server)}?switcher=GetFormats`, signal),
  ]);

  const table: Record<string, FormatEntry> = {};
  if (formats.status === 'fulfilled' && Array.isArray(formats.value)) {
    for (const f of formats.value) {
      const code = (f.key_string ?? '').trim();
      const id = (f.id ?? '').trim();
      if (!code || !id) continue;
      // Servers publish one row per translation of the same format. Keep the
      // first occurrence, which is the server's native language.
      if (table[code]) continue;
      table[code] = {
        code,
        id,
        worldId: (f.world_id ?? '').trim() || null,
        label: (f.name_string ?? '').trim() || code,
        description: (f.description_string ?? '').trim() || null,
      };
    }
  }

  const byWorldId: Record<string, FormatEntry[]> = {};
  for (const entry of Object.values(table)) {
    if (!entry.worldId) continue;
    (byWorldId[entry.worldId] ??= []).push(entry);
  }

  return {
    ...server,
    bbox: coverage.status === 'fulfilled' ? parseCoverage(coverage.value) : null,
    formats: table,
    byWorldId,
  };
}

/** Refreshes the root-server directory. Falls back to the bundled snapshot. */
export async function refreshRootServers(signal?: AbortSignal): Promise<RootServer[]> {
  try {
    const raw = await getJson<Array<{ id: string; name: string; rootURL: string }>>(
      ROOT_SERVER_DIRECTORY_URL,
      signal,
    );
    if (!Array.isArray(raw) || raw.length === 0) return BUNDLED_ROOT_SERVERS;
    return raw
      .filter((s) => s?.rootURL)
      .map((s) => ({ id: String(s.id), name: s.name, url: s.rootURL.replace(/\/+$/, '') }))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return BUNDLED_ROOT_SERVERS;
  }
}

// --------------------------------------------------------------------- routing

/** 0 when the point is inside the box, else km to its nearest edge. */
export function distanceToBboxKm(origin: LatLng, bbox: Bbox): number {
  const clamped = {
    latitude: Math.min(bbox.maxLat, Math.max(bbox.minLat, origin.latitude)),
    longitude: Math.min(bbox.maxLon, Math.max(bbox.minLon, origin.longitude)),
  };
  return haversineKm(origin, clamped);
}

/**
 * Servers worth asking about a location, nearest coverage first.
 *
 * Servers with no usable coverage box are kept as a last resort — better to ask
 * a server we cannot place than to leave a region unsearchable — but they sort
 * behind every server that does publish coverage.
 */
export function routeServers(
  profiles: ServerProfile[],
  origin: LatLng,
  count = FANOUT,
): ServerProfile[] {
  const scored = profiles.map((p) => ({
    p,
    d: p.bbox ? distanceToBboxKm(origin, p.bbox) : Number.POSITIVE_INFINITY,
  }));

  const covering = scored
    .filter((x) => x.d <= MAX_ROUTING_DISTANCE_KM)
    .sort((a, b) => a.d - b.d)
    .map((x) => x.p);

  if (covering.length >= count) return covering.slice(0, count);

  const unknown = scored.filter((x) => !Number.isFinite(x.d)).map((x) => x.p);
  return [...covering, ...unknown].slice(0, count);
}

// -------------------------------------------------------------------- querying

/**
 * `geo_width` is in miles on this switcher, so the radius is converted here. A
 * negative value would mean "auto-expand until you find N meetings", which we
 * deliberately avoid — an unbounded radius is how the official app ends up
 * offering someone a meeting in another state.
 */
function kmToMiles(km: number): number {
  return km / 1.609344;
}

type Translated = {
  params: URLSearchParams;
  /** World ids this server has no format for at all. */
  missing: string[];
  /**
   * Local code sets to verify client-side, one per requested world id. A meeting
   * must carry at least one code from every set.
   */
  requiredCodeSets: string[][];
};

/**
 * Translates world ids into this server's own format ids.
 *
 * Two subtleties, both load-bearing:
 *
 *   - Several local codes can share one world id (`BEG` and `NEW` both map to
 *     world `BEG`). `formats[]` ANDs its values, so sending both would demand a
 *     meeting tagged with BOTH and return almost nothing. In that case we send
 *     nothing to the server for that filter and enforce it client-side instead.
 *   - When exactly one local code matches, we can safely narrow server-side,
 *     which keeps the payload small.
 *
 * Either way the result is verified client-side, so a filter can never be
 * silently dropped.
 */
function buildParams(
  profile: ServerProfile,
  filters: SearchFilters,
  base: URLSearchParams,
): Translated {
  const params = new URLSearchParams(base);

  // BMLT weekdays are 1-indexed from Sunday.
  for (const day of filters.weekdays ?? []) {
    params.append('weekdays[]', String(day + 1));
  }

  const missing: string[] = [];
  const requiredCodeSets: string[][] = [];

  for (const worldId of filters.worldIds ?? []) {
    const entries = profile.byWorldId[worldId] ?? [];
    if (entries.length === 0) {
      missing.push(worldId);
      continue;
    }
    requiredCodeSets.push(entries.map((e) => e.code));
    if (entries.length === 1) params.append('formats[]', entries[0].id);
  }

  if (filters.text?.trim()) params.set('SearchString', filters.text.trim());

  return { params, missing, requiredCodeSets };
}

/** A meeting must carry at least one code from every required set. */
function matchesFormats(m: Meeting, requiredCodeSets: string[][]): boolean {
  return requiredCodeSets.every((set) => set.some((code) => m.formats.includes(code)));
}

async function queryServer(
  profile: ServerProfile,
  search: NearbySearch,
  signal?: AbortSignal,
): Promise<{ meetings: Meeting[]; missing: string[] }> {
  const base = new URLSearchParams({
    switcher: 'GetSearchResults',
    lat_val: String(search.origin.latitude),
    long_val: String(search.origin.longitude),
    geo_width: kmToMiles(search.radiusKm).toFixed(2),
    sort_keys: 'weekday_tinyint,start_time',
  });

  const { params, missing, requiredCodeSets } = buildParams(profile, search, base);

  // A format this region does not publish at all cannot be filtered on.
  // Returning its unfiltered list would look like a filtered one, so skip the
  // server and report it instead.
  if (missing.length > 0) return { meetings: [], missing };

  const raw = await getJson<BmltRawMeeting[]>(`${endpoint(profile)}?${params}`, signal);
  if (!Array.isArray(raw)) return { meetings: [], missing: [] };

  return {
    meetings: raw
      .map((r) => normalizeMeeting({ ...r, root_server_uri: r.root_server_uri || profile.url }))
      .filter((m) => matchesFormats(m, requiredCodeSets)),
    missing: [],
  };
}

function dedupe(meetings: Meeting[]): Meeting[] {
  const byKey = new Map<string, Meeting>();
  for (const m of meetings) if (!byKey.has(m.key)) byKey.set(m.key, m);
  return [...byKey.values()];
}

function matchesVenue(m: Meeting, venues?: VenueType[]): boolean {
  if (!venues || venues.length === 0) return true;
  if (venues.includes(m.venue)) return true;
  // A hybrid meeting satisfies both an in-person and a virtual filter.
  if (m.venue === 'hybrid') return venues.includes('in_person') || venues.includes('virtual');
  return false;
}

/**
 * Fans out to the routed servers and merges the results.
 *
 * `distanceKm` is recomputed locally rather than trusting each server's
 * `distance_in_km`, because those values are relative to that server's own
 * search and are not comparable across servers.
 */
export async function searchNearby(
  profiles: ServerProfile[],
  search: NearbySearch,
  signal?: AbortSignal,
): Promise<SearchOutcome> {
  const targets = routeServers(profiles, search.origin);
  const sourcesQueried: string[] = [];
  const sourcesFailed: SearchOutcome['sourcesFailed'] = [];
  const unsupportedFilters: SearchOutcome['unsupportedFilters'] = [];

  const settled = await Promise.allSettled(
    targets.map((profile) => queryServer(profile, search, signal)),
  );

  const collected: Meeting[] = [];
  settled.forEach((result, i) => {
    const server = targets[i];
    if (result.status === 'fulfilled') {
      if (result.value.missing.length > 0) {
        unsupportedFilters.push({ server: server.name, worldIds: result.value.missing });
      } else {
        sourcesQueried.push(server.name);
        collected.push(...result.value.meetings);
      }
    } else {
      sourcesFailed.push({
        server: server.name,
        reason: result.reason instanceof Error ? result.reason.message : 'request failed',
      });
    }
  });

  const meetings = dedupe(collected)
    .filter((m) => matchesVenue(m, search.venues))
    .map((m) => ({
      ...m,
      distanceKm:
        m.latitude !== null && m.longitude !== null
          ? haversineKm(search.origin, { latitude: m.latitude, longitude: m.longitude })
          : null,
    }))
    // Virtual meetings often carry no usable coordinates; keep them rather than
    // letting a null distance drop them or sort to the top.
    .filter((m) => m.distanceKm === null || m.distanceKm <= search.radiusKm * 1.05)
    .sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));

  return { meetings, sourcesQueried, sourcesFailed, unsupportedFilters };
}

/**
 * Text search across given servers. Used for "meetings in Denver" when location
 * access is denied, and for searching by meeting name.
 */
export async function searchText(
  profiles: ServerProfile[],
  filters: SearchFilters & { text: string },
  signal?: AbortSignal,
): Promise<SearchOutcome> {
  const sourcesQueried: string[] = [];
  const sourcesFailed: SearchOutcome['sourcesFailed'] = [];
  const unsupportedFilters: SearchOutcome['unsupportedFilters'] = [];

  const settled = await Promise.allSettled(
    profiles.map(async (profile) => {
      const base = new URLSearchParams({
        switcher: 'GetSearchResults',
        StringSearchIsAnAddress: '0',
        sort_keys: 'weekday_tinyint,start_time',
      });
      const { params, missing, requiredCodeSets } = buildParams(profile, filters, base);
      if (missing.length > 0) return { meetings: [] as Meeting[], missing };

      const raw = await getJson<BmltRawMeeting[]>(`${endpoint(profile)}?${params}`, signal);
      return {
        meetings: Array.isArray(raw)
          ? raw
              .map((r) =>
                normalizeMeeting({ ...r, root_server_uri: r.root_server_uri || profile.url }),
              )
              .filter((m) => matchesFormats(m, requiredCodeSets))
          : [],
        missing: [] as string[],
      };
    }),
  );

  const collected: Meeting[] = [];
  settled.forEach((result, i) => {
    const server = profiles[i];
    if (result.status === 'fulfilled') {
      if (result.value.missing.length > 0) {
        unsupportedFilters.push({ server: server.name, worldIds: result.value.missing });
      } else {
        sourcesQueried.push(server.name);
        collected.push(...result.value.meetings);
      }
    } else {
      sourcesFailed.push({
        server: server.name,
        reason: result.reason instanceof Error ? result.reason.message : 'request failed',
      });
    }
  });

  const meetings = dedupe(collected)
    .filter((m) => matchesVenue(m, filters.venues))
    .sort((a, b) => a.weekday - b.weekday || a.startMinute - b.startMinute);

  return { meetings, sourcesQueried, sourcesFailed, unsupportedFilters };
}
