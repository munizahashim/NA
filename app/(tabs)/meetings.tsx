import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { favouriteKeys, listFavourites, toggleFavourite } from '../../src/db/meetings';
import { FORMAT_FILTERS } from '../../src/lib/bmlt/formats';
import { WEEKDAY_SHORT, type Meeting, type VenueType } from '../../src/lib/bmlt/types';
import { weekdayOf } from '../../src/lib/civilDate';
import {
  EMPTY_FILTERS,
  getCurrentOrigin,
  useMeetingSearch,
  type Filters,
  type Origin,
} from '../../src/hooks/useMeetingSearch';
import { useApp } from '../../src/store/AppProvider';
import { radius, space } from '../../src/theme/theme';
import { useTheme } from '../../src/theme/useTheme';
import { Button } from '../../src/ui/Button';
import { Card } from '../../src/ui/Card';
import { Chip } from '../../src/ui/Pill';
import { Empty } from '../../src/ui/Section';
import { DayHeader, MeetingRow } from '../../src/ui/MeetingRow';
import { Txt } from '../../src/ui/Txt';

type Mode = 'nearby' | 'saved';

/**
 * Find a meeting.
 *
 * The official app's most common complaint is that finding a meeting got harder,
 * so this screen is built around one default that needs no input: meetings near
 * me, today first. Everything else — other days, filters, text search — is
 * optional and one tap away.
 */
export default function MeetingsScreen() {
  const router = useRouter();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { settings, today, update } = useApp();

  const [mode, setMode] = useState<Mode>('nearby');
  const [filters, setFilters] = useState<Filters>(() => ({
    ...EMPTY_FILTERS,
    // Default to today, which is what someone opening this screen almost always
    // wants. Clearing it is one tap.
    weekdays: [weekdayOf(today)],
  }));
  const [filterSheet, setFilterSheet] = useState(false);
  const [query, setQuery] = useState('');
  const [origin, setOrigin] = useState<Origin | null>(
    settings.lastLatitude !== null && settings.lastLongitude !== null
      ? { latitude: settings.lastLatitude, longitude: settings.lastLongitude }
      : null,
  );
  const [locating, setLocating] = useState(false);
  const [locationDenied, setLocationDenied] = useState(false);

  const [favourites, setFavourites] = useState<Meeting[]>([]);
  const [favKeys, setFavKeys] = useState<Set<string>>(new Set());

  const { state, profiling, searchToken, searchAt, searchByText } = useMeetingSearch(
    settings.units,
    settings.searchRadius,
  );

  const reloadFavourites = useCallback(async () => {
    const [list, keys] = await Promise.all([listFavourites(), favouriteKeys()]);
    setFavourites(list);
    setFavKeys(keys);
  }, []);

  useEffect(() => {
    void reloadFavourites();
  }, [reloadFavourites]);

  const locate = useCallback(async () => {
    setLocating(true);
    const result = await getCurrentOrigin();
    setLocating(false);

    if (result.status === 'granted') {
      setLocationDenied(false);
      setOrigin(result.origin);
      // Remembered so the next launch can search before the GPS fix lands.
      void update('lastLatitude', result.origin.latitude);
      void update('lastLongitude', result.origin.longitude);
    } else if (result.status === 'denied') {
      setLocationDenied(true);
    }
  }, [update]);

  useEffect(() => {
    if (origin === null && !locationDenied) void locate();
  }, [origin, locationDenied, locate]);

  useEffect(() => {
    if (mode !== 'nearby' || !origin) return;
    void searchAt(origin, filters);
    // `searchToken`, not `profiles`: it changes twice, not once per profiling
    // batch, so an in-flight search is not repeatedly aborted.
  }, [mode, origin, filters, searchAt, searchToken]);

  const grouped = useMemo(() => groupByDay(state.meetings), [state.meetings]);
  const activeFilterCount =
    filters.worldIds.length + filters.venues.length + (filters.weekdays.length > 0 ? 1 : 0);

  const shown = mode === 'saved' ? favourites : state.meetings;

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      {/* ------------------------------------------------------------- controls */}
      <View style={{ paddingHorizontal: space(4), paddingBottom: space(3) }}>
        <View style={{ flexDirection: 'row', gap: space(2) }}>
          <View
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              gap: space(2),
              backgroundColor: c.surface,
              borderWidth: 1,
              borderColor: c.border,
              borderRadius: radius.pill,
              paddingHorizontal: space(4),
              height: 46,
            }}
          >
            <Ionicons name="search" size={17} color={c.textFaint} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Town, or meeting name"
              placeholderTextColor={c.textFaint}
              returnKeyType="search"
              onSubmitEditing={() => {
                if (query.trim().length < 2) return;
                setMode('nearby');
                void searchByText(query.trim(), filters);
              }}
              style={{ flex: 1, color: c.text, fontSize: 15 }}
            />
            {query.length > 0 ? (
              <Pressable onPress={() => setQuery('')} hitSlop={8}>
                <Ionicons name="close-circle" size={17} color={c.textFaint} />
              </Pressable>
            ) : null}
          </View>

          <Pressable
            onPress={() => setFilterSheet(true)}
            accessibilityRole="button"
            accessibilityLabel="Filters"
            style={{
              width: 46,
              height: 46,
              borderRadius: radius.pill,
              backgroundColor: activeFilterCount > 0 ? c.primary : c.surface,
              borderWidth: 1,
              borderColor: activeFilterCount > 0 ? c.primary : c.border,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons
              name="options-outline"
              size={20}
              color={activeFilterCount > 0 ? c.onPrimary : c.textMuted}
            />
          </Pressable>
        </View>

        <View style={{ flexDirection: 'row', gap: space(2), marginTop: space(3) }}>
          <Chip label="Nearby" selected={mode === 'nearby'} onPress={() => setMode('nearby')} />
          <Chip
            label={`Saved${favourites.length ? ` (${favourites.length})` : ''}`}
            selected={mode === 'saved'}
            onPress={() => setMode('saved')}
          />
          {mode === 'nearby' ? (
            <Chip label="Use my location" selected={false} onPress={locate} />
          ) : null}
        </View>
      </View>

      {/* -------------------------------------------------------------- results */}
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: space(4),
          paddingBottom: insets.bottom + space(10),
        }}
      >
        {mode === 'nearby' ? (
          <StatusBanner
            state={state}
            locating={locating}
            profiling={profiling}
            locationDenied={locationDenied}
            onRetryLocation={locate}
          />
        ) : null}

        {/*
          `state.searched` gates the nearby empty state: with location off no search
          has run, so an empty list is not a result. Reporting "No meetings found"
          there told the user their area has nothing when nothing had been asked.
        */}
        {shown.length === 0 &&
        !state.loading &&
        !locating &&
        !profiling &&
        (mode === 'saved' || state.searched) ? (
          mode === 'saved' ? (
            <Empty
              icon="bookmark-outline"
              title="No saved meetings"
              body="Tap the bookmark on any meeting to keep it here. Saved meetings work offline and show on the Today screen."
            />
          ) : (
            <Empty
              icon="location-outline"
              title="No meetings found"
              body={
                state.error ??
                'Try a wider radius in Settings, clear some filters, or search for a nearby town by name.'
              }
            />
          )
        ) : null}

        {mode === 'saved' ? (
          <Card padded={false} style={{ marginTop: space(4) }}>
            <View style={{ paddingHorizontal: space(4) }}>
              {favourites.map((m, i) => (
                <MeetingRow
                  key={m.key}
                  meeting={m}
                  units={settings.units}
                  favourite
                  last={i === favourites.length - 1}
                  onPress={() => router.push({ pathname: '/meeting/[key]', params: { key: m.key } })}
                  onToggleFavourite={async () => {
                    await toggleFavourite(m);
                    await reloadFavourites();
                  }}
                />
              ))}
            </View>
          </Card>
        ) : (
          grouped.map(([weekday, meetings]) => (
            <View key={weekday}>
              {/* Only label days when the results span more than one. */}
              {grouped.length > 1 ? <DayHeader weekday={weekday} /> : null}
              <Card padded={false} style={{ marginTop: grouped.length > 1 ? 0 : space(4) }}>
                <View style={{ paddingHorizontal: space(4) }}>
                  {meetings.map((m, i) => (
                    <MeetingRow
                      key={m.key}
                      meeting={m}
                      units={settings.units}
                      favourite={favKeys.has(m.key)}
                      showDay={false}
                      last={i === meetings.length - 1}
                      onPress={() =>
                        router.push({ pathname: '/meeting/[key]', params: { key: m.key } })
                      }
                      onToggleFavourite={async () => {
                        await toggleFavourite(m);
                        await reloadFavourites();
                      }}
                    />
                  ))}
                </View>
              </Card>
            </View>
          ))
        )}

        {mode === 'nearby' && state.sources.length > 0 ? (
          <Txt variant="micro" color="textFaint" style={{ marginTop: space(5) }}>
            Data from {state.sources.join(', ')}. Meeting details are published by local service
            bodies and can change without notice — ring ahead if it matters.
          </Txt>
        ) : null}
      </ScrollView>

      <FilterSheet
        visible={filterSheet}
        filters={filters}
        onClose={() => setFilterSheet(false)}
        onChange={setFilters}
      />
    </View>
  );
}

function StatusBanner({
  state,
  locating,
  profiling,
  locationDenied,
  onRetryLocation,
}: {
  state: ReturnType<typeof useMeetingSearch>['state'];
  locating: boolean;
  /** Directory still being built — not the same as "found nothing". */
  profiling: boolean;
  locationDenied: boolean;
  onRetryLocation: () => void;
}) {
  const { c } = useTheme();

  if (locationDenied) {
    return (
      <Card tone="soft" style={{ marginTop: space(4) }}>
        <Txt variant="bodyMedium">Location is off</Txt>
        <Txt variant="caption" color="textMuted" style={{ marginTop: space(2) }}>
          Search for a town by name instead, or turn location on. It is only used to sort meetings by
          distance and is never stored anywhere but this phone.
        </Txt>
        <Button
          label="Try location again"
          variant="secondary"
          onPress={onRetryLocation}
          style={{ marginTop: space(4) }}
        />
      </Card>
    );
  }

  if (locating || profiling || state.loading) {
    return (
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space(2),
          paddingVertical: space(4),
        }}
      >
        <ActivityIndicator size="small" color={c.primary} />
        <Txt variant="caption" color="textMuted">
          {locating
            ? 'Finding your location…'
            : profiling
              ? 'Loading meeting directories… this only happens once.'
              : 'Searching meeting directories…'}
        </Txt>
      </View>
    );
  }

  if (state.offline && state.cachedAt) {
    return (
      <Card tone="flat" style={{ marginTop: space(4), borderColor: c.gold }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
          <Ionicons name="cloud-offline-outline" size={17} color={c.gold} />
          <Txt variant="captionMedium" style={{ color: c.gold }}>
            Offline — showing saved results
          </Txt>
        </View>
        <Txt variant="caption" color="textMuted" style={{ marginTop: space(2) }}>
          Last updated {describeAge(state.cachedAt)}. Times and places may have changed since.
        </Txt>
      </Card>
    );
  }

  if (state.unsupported.length > 0) {
    return (
      <Card tone="flat" style={{ marginTop: space(4) }}>
        <Txt variant="captionMedium">Some regions were skipped</Txt>
        <Txt variant="caption" color="textMuted" style={{ marginTop: space(2) }}>
          {state.unsupported.map((u) => u.server).join(', ')} do not publish one of the filters you
          picked, so they were left out rather than shown unfiltered.
        </Txt>
      </Card>
    );
  }

  return null;
}

function FilterSheet({
  visible,
  filters,
  onClose,
  onChange,
}: {
  visible: boolean;
  filters: Filters;
  onClose: () => void;
  onChange: (f: Filters) => void;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();

  const toggle = <T,>(list: T[], value: T): T[] =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

  const venues: Array<{ value: VenueType; label: string }> = [
    { value: 'in_person', label: 'In person' },
    { value: 'virtual', label: 'Online' },
    { value: 'hybrid', label: 'Hybrid' },
  ];

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: c.canvas }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: space(4),
            paddingTop: space(5),
          }}
        >
          <Txt variant="title3">Filters</Txt>
          <Pressable onPress={onClose} hitSlop={10}>
            <Ionicons name="close" size={24} color={c.textMuted} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={{ padding: space(4), paddingBottom: insets.bottom + space(24) }}>
          <Txt variant="eyebrow" color="textFaint" uppercase>
            Day
          </Txt>
          <View style={{ flexDirection: 'row', gap: space(2), marginTop: space(3), flexWrap: 'wrap' }}>
            {WEEKDAY_SHORT.map((label, index) => (
              <Chip
                key={label}
                label={label}
                selected={filters.weekdays.includes(index)}
                onPress={() => onChange({ ...filters, weekdays: toggle(filters.weekdays, index) })}
              />
            ))}
          </View>

          <Txt variant="eyebrow" color="textFaint" uppercase style={{ marginTop: space(7) }}>
            Where
          </Txt>
          <View style={{ flexDirection: 'row', gap: space(2), marginTop: space(3), flexWrap: 'wrap' }}>
            {venues.map((v) => (
              <Chip
                key={v.value}
                label={v.label}
                selected={filters.venues.includes(v.value)}
                onPress={() => onChange({ ...filters, venues: toggle(filters.venues, v.value) })}
              />
            ))}
          </View>

          {(['access', 'audience', 'content'] as const).map((group) => (
            <View key={group}>
              <Txt variant="eyebrow" color="textFaint" uppercase style={{ marginTop: space(7) }}>
                {group === 'access' ? 'Access' : group === 'audience' ? 'Who it is for' : 'Format'}
              </Txt>
              <View style={{ flexDirection: 'row', gap: space(2), marginTop: space(3), flexWrap: 'wrap' }}>
                {FORMAT_FILTERS.filter((f) => f.group === group).map((f) => (
                  <Chip
                    key={f.worldId}
                    label={f.label}
                    selected={filters.worldIds.includes(f.worldId)}
                    onPress={() =>
                      onChange({ ...filters, worldIds: toggle(filters.worldIds, f.worldId) })
                    }
                  />
                ))}
              </View>
            </View>
          ))}

          <Txt variant="caption" color="textFaint" style={{ marginTop: space(7) }}>
            Not every region publishes every format. Regions that cannot honour a filter are left out
            of the results rather than shown unfiltered, and named above the list.
          </Txt>
        </ScrollView>

        <View
          style={{
            padding: space(4),
            paddingBottom: insets.bottom + space(4),
            borderTopWidth: 1,
            borderTopColor: c.border,
            backgroundColor: c.surface,
            flexDirection: 'row',
            gap: space(3),
          }}
        >
          <Button
            label="Clear all"
            variant="secondary"
            full={false}
            onPress={() => onChange(EMPTY_FILTERS)}
            style={{ flex: 1 }}
          />
          <Button label="Done" full={false} onPress={onClose} style={{ flex: 1 }} />
        </View>
      </View>
    </Modal>
  );
}

/** Groups results by weekday, keeping each day's meetings in time order. */
function groupByDay(meetings: Meeting[]): Array<[number, Meeting[]]> {
  const map = new Map<number, Meeting[]>();
  for (const m of meetings) {
    const list = map.get(m.weekday);
    if (list) list.push(m);
    else map.set(m.weekday, [m]);
  }
  return [...map.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([day, list]) => [day, list.sort((a, b) => a.startMinute - b.startMinute)] as [number, Meeting[]]);
}

function describeAge(timestamp: number): string {
  const minutes = Math.floor((Date.now() - timestamp) / 60_000);
  if (minutes < 60) return `${Math.max(1, minutes)} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}
