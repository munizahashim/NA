import * as Location from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';

import {
  fetchServerProfile,
  refreshRootServers,
  searchNearby,
  searchText,
  type SearchOutcome,
  type ServerProfile,
} from '../lib/bmlt/client';
import { BUNDLED_ROOT_SERVERS } from '../lib/bmlt/rootServers';
import type { Meeting, VenueType } from '../lib/bmlt/types';
import {
  cacheMeetings,
  cachedNearby,
  loadServerProfiles,
  saveServerProfiles,
  staleServers,
} from '../db/meetings';
import { radiusToKm, type UnitPreference } from '../db/settings';

/**
 * Meeting search with an offline fallback.
 *
 * Flow, in order of what the user experiences:
 *
 *   1. Show cached results immediately if there are any. Something on screen in
 *      50ms beats a spinner, and when you have no signal it is all you will get.
 *   2. Fire the live search. When it lands, replace the list and cache it.
 *   3. If the live search fails entirely, keep the cached list and say plainly
 *      that it is offline data from a given time — never silently present stale
 *      results as current.
 *
 * Server profiling is lazy and incremental: profiles live in SQLite for a
 * fortnight, and only servers missing or expired get re-fetched.
 */

export type SearchState = {
  meetings: Meeting[];
  loading: boolean;
  /** Set while showing cached data because the network failed. */
  offline: boolean;
  /** When the cached data being shown was stored. */
  cachedAt: number | null;
  error: string | null;
  /** Regions that answered, for the coverage note under the list. */
  sources: string[];
  /** Regions that failed, so the user knows coverage is incomplete. */
  failedSources: string[];
  /** Filters a region could not honour, rather than silently ignoring them. */
  unsupported: Array<{ server: string; worldIds: string[] }>;
  /**
   * True once a search has actually run to completion. An empty list is only an
   * answer after this; before it, nothing has been asked. Location being off means
   * `searchAt` is never called at all, and the screen was reporting that untouched
   * empty list as "No meetings found" underneath "Location is off" — the same
   * false negative as reporting nothing found while the directory is still loading.
   */
  searched: boolean;
};

export type Filters = {
  weekdays: number[];
  worldIds: string[];
  venues: VenueType[];
};

export const EMPTY_FILTERS: Filters = { weekdays: [], worldIds: [], venues: [] };

const EMPTY_STATE: SearchState = {
  meetings: [],
  loading: false,
  offline: false,
  cachedAt: null,
  error: null,
  sources: [],
  failedSources: [],
  unsupported: [],
  searched: false,
};

export type Origin = { latitude: number; longitude: number };

export function useMeetingSearch(units: UnitPreference, radius: number) {
  const [state, setState] = useState<SearchState>(EMPTY_STATE);
  const [profiles, setProfiles] = useState<ServerProfile[]>([]);
  /**
   * True while the directory is still being built. Without this the first visit
   * to Meetings searches an empty server set, finds nothing, and tells the user
   * "no meeting directory covers this area" — which is false and, on a first
   * launch, stays on screen for a minute or more.
   */
  const [profiling, setProfiling] = useState(true);
  const inFlight = useRef<AbortController | null>(null);

  /**
   * Profiles are read through a ref inside `searchAt` so that callback keeps a
   * stable identity.
   *
   * Depending on `profiles` directly caused a live bug: each of the ~7 profiling
   * batches produced a new `searchAt`, which re-fired the caller's effect, which
   * aborted the search already in flight. The search therefore never completed
   * and the screen sat on "Searching meeting directories…" indefinitely.
   *
   * `searchToken` below is the deliberate, coarse re-search signal instead.
   */
  const profilesRef = useRef<ServerProfile[]>([]);

  /**
   * Bumped only when it is genuinely worth searching again: when the first
   * servers become available, and once when profiling finishes. Callers put this
   * in their effect deps rather than `profiles`.
   */
  const [searchToken, setSearchToken] = useState(0);

  // Load cached profiles straight away so the first search can route without
  // waiting on the network, then top up whatever is stale in the background.
  useEffect(() => {
    let cancelled = false;

    (async () => {
      const publish = (next: ServerProfile[]) => {
        const wasEmpty = profilesRef.current.length === 0;
        profilesRef.current = next;
        setProfiles(next);
        // Only the first arrival warrants an immediate re-search; later batches
        // are picked up when profiling finishes.
        if (wasEmpty && next.length > 0) setSearchToken((n) => n + 1);
      };

      const cached = await loadServerProfiles();
      if (cancelled) return;
      if (cached.length > 0) {
        publish(cached);
        setProfiling(false);
      }

      const directory = await refreshRootServers();
      const known = directory.length > 0 ? directory : BUNDLED_ROOT_SERVERS;
      const stale = await staleServers(known);
      if (cancelled) return;
      if (stale.length === 0) {
        setProfiling(false);
        return;
      }

      // Batched rather than all at once: forty simultaneous requests on a phone
      // network is a good way to have most of them time out.
      //
      // Each batch is saved and published as it lands, instead of waiting for all
      // ~40 servers. Profiling the full list takes over a minute on a slow
      // connection, and the user's own region is usually reachable long before
      // that — so searching can start working almost immediately.
      const BATCH = 6;
      for (let i = 0; i < stale.length; i += BATCH) {
        if (cancelled) return;
        const batch = await Promise.allSettled(
          stale.slice(i, i + BATCH).map((s) => fetchServerProfile(s)),
        );
        const fetched = batch
          .filter((r): r is PromiseFulfilledResult<ServerProfile> => r.status === 'fulfilled')
          .map((r) => r.value);

        if (cancelled) return;
        if (fetched.length > 0) {
          await saveServerProfiles(fetched);
          if (cancelled) return;
          publish(await loadServerProfiles());
        }
        // Stop showing the loading state once anything usable exists.
        setProfiling(false);
      }
    })()
      .catch(() => undefined)
      .finally(() => {
        if (cancelled) return;
        setProfiling(false);
        // One final search now the full directory is known, in case the user's
        // region was profiled in a later batch than the first search used.
        setSearchToken((n) => n + 1);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const searchAt = useCallback(
    async (origin: Origin, filters: Filters) => {
      inFlight.current?.abort();
      const controller = new AbortController();
      inFlight.current = controller;

      const radiusKm = radiusToKm(radius, units);

      // 1. Cache first, so there is something to look at immediately.
      const cached = await cachedNearby(origin, radiusKm, { weekdays: filters.weekdays });
      if (controller.signal.aborted) return;
      setState((prev) => ({
        ...prev,
        meetings: cached.meetings,
        cachedAt: cached.cachedAt,
        loading: true,
        offline: false,
        error: null,
      }));

      // With no servers profiled yet there is nothing to route to. Searching
      // anyway would report "no directory covers this area", which is wrong —
      // stay in the loading state and let the profiling effect re-trigger this.
      const available = profilesRef.current;
      if (available.length === 0) return;

      // 2. Live search.
      try {
        const outcome: SearchOutcome = await searchNearby(
          available,
          { origin, radiusKm, ...filters },
          controller.signal,
        );
        if (controller.signal.aborted) return;

        setState({
          meetings: outcome.meetings,
          loading: false,
          offline: false,
          cachedAt: null,
          error:
            outcome.meetings.length === 0 && outcome.sourcesQueried.length === 0
              ? 'No meeting directory covers this area yet.'
              : null,
          sources: outcome.sourcesQueried,
          failedSources: outcome.sourcesFailed.map((f) => f.server),
          unsupported: outcome.unsupportedFilters,
          searched: true,
        });

        void cacheMeetings(outcome.meetings);
      } catch (err) {
        if (controller.signal.aborted) return;
        // 3. Keep the cached list and be explicit that it is not live.
        setState({
          ...EMPTY_STATE,
          meetings: cached.meetings,
          cachedAt: cached.cachedAt,
          offline: true,
          searched: true,
          error:
            cached.meetings.length > 0
              ? null
              : err instanceof Error
                ? err.message
                : 'Could not reach any meeting directory.',
        });
      }
    },
    [radius, units],
  );

  const searchByText = useCallback(
    async (text: string, filters: Filters) => {
      inFlight.current?.abort();
      const controller = new AbortController();
      inFlight.current = controller;

      setState((prev) => ({ ...prev, loading: true, error: null, offline: false }));

      try {
        // Text search cannot be routed geographically, so it goes to the servers
        // already profiled. Capped: a name search across forty regions would be
        // forty requests for a result the user reads the top of.
        const outcome = await searchText(
          profilesRef.current.slice(0, 8),
          { text, ...filters },
          controller.signal,
        );
        if (controller.signal.aborted) return;
        setState({
          meetings: outcome.meetings,
          loading: false,
          offline: false,
          cachedAt: null,
          error: outcome.meetings.length === 0 ? `Nothing found for “${text}”.` : null,
          sources: outcome.sourcesQueried,
          failedSources: outcome.sourcesFailed.map((f) => f.server),
          unsupported: outcome.unsupportedFilters,
          searched: true,
        });
        void cacheMeetings(outcome.meetings);
      } catch (err) {
        if (controller.signal.aborted) return;
        setState({
          ...EMPTY_STATE,
          searched: true,
          error: err instanceof Error ? err.message : 'Search failed.',
        });
      }
    },
    [],
  );

  useEffect(() => () => inFlight.current?.abort(), []);

  return {
    state,
    profiles,
    profiling,
    /** Put this in effect deps instead of `profiles` — see the note above. */
    searchToken,
    searchAt,
    searchByText,
    profilesReady: profiles.length > 0,
  };
}

export type LocationState =
  | { status: 'idle' }
  | { status: 'requesting' }
  | { status: 'granted'; origin: Origin }
  | { status: 'denied' }
  | { status: 'failed'; reason: string };

/**
 * One-shot location fix.
 *
 * Uses `Balanced` accuracy: a meeting search does not need metre-level precision,
 * and asking for `High` costs battery and takes noticeably longer to return. Falls
 * back to the last known position, which is usually instant and plenty good
 * enough for "meetings within 15 miles".
 */
export async function getCurrentOrigin(): Promise<LocationState> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return { status: 'denied' };

    const last = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60 * 1000 });
    if (last) {
      return {
        status: 'granted',
        origin: { latitude: last.coords.latitude, longitude: last.coords.longitude },
      };
    }

    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    return {
      status: 'granted',
      origin: { latitude: position.coords.latitude, longitude: position.coords.longitude },
    };
  } catch (err) {
    return { status: 'failed', reason: err instanceof Error ? err.message : 'Location unavailable' };
  }
}
