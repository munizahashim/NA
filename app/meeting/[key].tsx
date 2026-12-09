import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { Alert, Linking, Platform, Pressable, View } from 'react-native';

import { getMeetingByKey, recordAttendance, toggleFavourite, favouriteKeys } from '../../src/db/meetings';
import { formatDistance } from '../../src/db/settings';
import { fallbackLabel } from '../../src/lib/bmlt/formats';
import { formatMinute, WEEKDAY_NAMES, type Meeting } from '../../src/lib/bmlt/types';
import { toISO } from '../../src/lib/civilDate';
import { useApp } from '../../src/store/AppProvider';
import { space } from '../../src/theme/theme';
import { useTheme } from '../../src/theme/useTheme';
import { Button } from '../../src/ui/Button';
import { Card } from '../../src/ui/Card';
import { Pill } from '../../src/ui/Pill';
import { Screen } from '../../src/ui/Screen';
import { Empty, ListRow, Section } from '../../src/ui/Section';
import { Txt } from '../../src/ui/Txt';

/**
 * Meeting detail.
 *
 * Built around the three things someone actually needs: how do I get there, how
 * do I get in, and can I log that I went. Directions open the platform's own maps
 * app rather than an embedded map — a native map view would be a large dependency
 * that is not in Expo Go, and what people want here is turn-by-turn anyway.
 */
export default function MeetingDetailScreen() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const router = useRouter();
  const { c } = useTheme();
  const { settings, today } = useApp();

  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState(false);
  const [logged, setLogged] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [found, keys] = await Promise.all([getMeetingByKey(String(key)), favouriteKeys()]);
      if (cancelled) return;
      setMeeting(found);
      setSaved(keys.has(String(key)));
      setLoading(false);
    })().catch(() => setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [key]);

  if (loading) return <Screen />;

  if (!meeting) {
    return (
      <Screen>
        <Empty
          icon="help-circle-outline"
          title="Meeting not available"
          body="This meeting is no longer in your saved list or offline cache. Search again to load it fresh."
        />
        <Button label="Back to search" variant="secondary" onPress={() => router.back()} />
      </Screen>
    );
  }

  const endMinute = meeting.startMinute + meeting.durationMinutes;
  const address = meeting.address;

  const openDirections = () => {
    // Prefer coordinates: BMLT addresses are user-entered and frequently fail to
    // geocode, whereas the lat/long came from the server's own geocoding.
    const label = encodeURIComponent(meeting.locationName ?? meeting.name);
    const coords =
      meeting.latitude !== null && meeting.longitude !== null
        ? `${meeting.latitude},${meeting.longitude}`
        : null;

    const url = coords
      ? Platform.select({
          ios: `maps://?daddr=${coords}&q=${label}`,
          android: `geo:${coords}?q=${coords}(${label})`,
          default: `https://www.google.com/maps/search/?api=1&query=${coords}`,
        })
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address ?? meeting.name)}`;

    Linking.openURL(url).catch(() =>
      Alert.alert('Could not open maps', 'No maps app is available on this device.'),
    );
  };

  return (
    <Screen>
      <Txt variant="title1" style={{ marginTop: space(2) }}>
        {meeting.name}
      </Txt>

      <View style={{ flexDirection: 'row', gap: space(2), marginTop: space(3), flexWrap: 'wrap' }}>
        <Pill
          label={
            meeting.venue === 'virtual' ? 'Online' : meeting.venue === 'hybrid' ? 'Hybrid' : 'In person'
          }
          tone="primary"
        />
        {meeting.distanceKm !== null ? (
          <Pill label={formatDistance(meeting.distanceKm, settings.units)} />
        ) : null}
        {meeting.language !== 'en' ? <Pill label={meeting.language.toUpperCase()} /> : null}
      </View>

      {/* ----------------------------------------------------------------- when */}
      <Card style={{ marginTop: space(5) }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
          <Ionicons name="time-outline" size={22} color={c.primary} />
          <View style={{ flex: 1 }}>
            <Txt variant="bodyMedium">
              {WEEKDAY_NAMES[meeting.weekday]}, {formatMinute(meeting.startMinute)}
            </Txt>
            <Txt variant="caption" color="textMuted" style={{ marginTop: 2 }}>
              Runs about {formatDuration(meeting.durationMinutes)} · ends around{' '}
              {formatMinute(endMinute % 1440)}
            </Txt>
          </View>
        </View>

        {meeting.timeZone ? (
          <Txt variant="caption" color="textFaint" style={{ marginTop: space(3) }}>
            Times are local to the meeting ({meeting.timeZone.replace(/_/g, ' ')}).
          </Txt>
        ) : null}
      </Card>

      {/* ---------------------------------------------------------------- where */}
      {meeting.venue !== 'virtual' ? (
        <Section title="Getting there">
          <Card>
            {meeting.locationName ? <Txt variant="bodyMedium">{meeting.locationName}</Txt> : null}
            {address ? (
              <Txt variant="body" color="textMuted" style={{ marginTop: space(1) }}>
                {address}
              </Txt>
            ) : (
              <Txt variant="body" color="textMuted">
                No address published. Ring the contact below before setting off.
              </Txt>
            )}
            {meeting.locationInfo ? (
              <View
                style={{
                  marginTop: space(3),
                  padding: space(3),
                  backgroundColor: c.surfaceAlt,
                  borderRadius: 10,
                }}
              >
                <Txt variant="caption">{meeting.locationInfo}</Txt>
              </View>
            ) : null}

            <View style={{ flexDirection: 'row', gap: space(3), marginTop: space(4) }}>
              <Button
                label="Directions"
                icon="navigate-outline"
                full={false}
                onPress={openDirections}
                style={{ flex: 1 }}
              />
              {address ? (
                <Button
                  label="Copy"
                  variant="secondary"
                  icon="copy-outline"
                  full={false}
                  onPress={async () => {
                    await Clipboard.setStringAsync(address);
                    Alert.alert('Address copied');
                  }}
                  style={{ flex: 1 }}
                />
              ) : null}
            </View>
          </Card>
        </Section>
      ) : null}

      {/* -------------------------------------------------------------- joining */}
      {meeting.venue !== 'in_person' ? (
        <Section title="Joining online">
          <Card>
            {meeting.virtualLink ? (
              <Button
                label="Open meeting link"
                icon="videocam-outline"
                onPress={() => {
                  WebBrowser.openBrowserAsync(meeting.virtualLink as string).catch(() =>
                    Linking.openURL(meeting.virtualLink as string).catch(() =>
                      Alert.alert('Could not open the link'),
                    ),
                  );
                }}
              />
            ) : null}

            {meeting.virtualInfo ? (
              <Pressable
                onPress={async () => {
                  await Clipboard.setStringAsync(meeting.virtualInfo as string);
                  Alert.alert('Copied');
                }}
                style={{
                  marginTop: space(3),
                  padding: space(3),
                  backgroundColor: c.surfaceAlt,
                  borderRadius: 10,
                }}
              >
                <Txt variant="micro" color="textFaint" uppercase>
                  Meeting ID / password — tap to copy
                </Txt>
                <Txt variant="body" style={{ marginTop: space(1) }}>
                  {meeting.virtualInfo}
                </Txt>
              </Pressable>
            ) : null}

            {meeting.phoneNumber ? (
              <ListRow
                icon="call-outline"
                title="Dial in by phone"
                subtitle={meeting.phoneNumber}
                onPress={() => Linking.openURL(`tel:${meeting.phoneNumber?.replace(/[^\d+*#,]/g, '')}`)}
                last
              />
            ) : null}
          </Card>
        </Section>
      ) : null}

      {/* -------------------------------------------------------------- formats */}
      {meeting.formats.length > 0 ? (
        <Section title="Format">
          <Card>
            <View style={{ flexDirection: 'row', gap: space(2), flexWrap: 'wrap' }}>
              {meeting.formats.map((code) => (
                <Pill key={code} label={fallbackLabel(code)} />
              ))}
            </View>
          </Card>
        </Section>
      ) : null}

      {meeting.comments ? (
        <Section title="Notes from the group">
          <Card>
            <Txt variant="reading">{meeting.comments}</Txt>
          </Card>
        </Section>
      ) : null}

      {/* -------------------------------------------------------------- contact */}
      {meeting.contactPhone || meeting.contactEmail ? (
        <Section title="Contact">
          <Card padded={false}>
            <View style={{ paddingHorizontal: space(4) }}>
              {meeting.contactPhone ? (
                <ListRow
                  icon="call-outline"
                  title="Call the group"
                  subtitle={meeting.contactPhone}
                  onPress={() =>
                    Linking.openURL(`tel:${meeting.contactPhone?.replace(/[^\d+*#,]/g, '')}`)
                  }
                  last={!meeting.contactEmail}
                />
              ) : null}
              {meeting.contactEmail ? (
                <ListRow
                  icon="mail-outline"
                  title="Email the group"
                  subtitle={meeting.contactEmail}
                  onPress={() => Linking.openURL(`mailto:${meeting.contactEmail}`)}
                  last
                />
              ) : null}
            </View>
          </Card>
        </Section>
      ) : null}

      {/* --------------------------------------------------------------- actions */}
      <View style={{ marginTop: space(7), gap: space(3) }}>
        <Button
          label={saved ? 'Saved — tap to remove' : 'Save this meeting'}
          variant={saved ? 'secondary' : 'primary'}
          icon={saved ? 'bookmark' : 'bookmark-outline'}
          onPress={async () => {
            setSaved(await toggleFavourite(meeting));
          }}
        />
        <Button
          label={logged ? 'Logged for today' : 'I went to this meeting'}
          variant="secondary"
          icon={logged ? 'checkmark-circle' : 'checkmark-circle-outline'}
          disabled={logged}
          onPress={async () => {
            await recordAttendance(toISO(today), meeting.name, meeting.key);
            setLogged(true);
          }}
        />
      </View>

      <Txt variant="micro" color="textFaint" style={{ marginTop: space(6) }}>
        Published by {meeting.serviceBodyName || 'a local service body'}. Details can change without
        notice — if you are travelling a long way, ring first.
      </Txt>
    </Screen>
  );
}

function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} hour${h === 1 ? '' : 's'}` : `${h}h ${m}m`;
}
