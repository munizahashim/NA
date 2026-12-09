import { Ionicons } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';

import { chipCodes, fallbackLabel } from '../lib/bmlt/formats';
import { formatMinute, WEEKDAY_SHORT, type Meeting } from '../lib/bmlt/types';
import { formatDistance, type UnitPreference } from '../db/settings';
import { radius, space } from '../theme/theme';
import { useTheme } from '../theme/useTheme';
import { Pill } from './Pill';
import { Txt } from './Txt';

/**
 * One meeting in a list.
 *
 * Layout puts day and time in a fixed-width leading column so the eye can scan
 * times down the list without the ragged edge you get from inline text. Distance
 * is trailing, because it is the tiebreaker rather than the thing you scan for.
 */
export function MeetingRow({
  meeting,
  units,
  favourite,
  onPress,
  onToggleFavourite,
  showDay = true,
  last,
}: {
  meeting: Meeting;
  units: UnitPreference;
  favourite: boolean;
  onPress: () => void;
  onToggleFavourite?: () => void;
  showDay?: boolean;
  last?: boolean;
}) {
  const { c } = useTheme();
  const codes = chipCodes(meeting.formats);

  const where =
    meeting.venue === 'virtual'
      ? 'Online meeting'
      : [meeting.locationName, meeting.city].filter(Boolean).join(' · ') || 'Location not listed';

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        gap: space(3),
        paddingVertical: space(3.5),
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: c.border,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <View style={{ width: 62 }}>
        {showDay ? (
          <Txt variant="micro" color="textFaint" uppercase>
            {WEEKDAY_SHORT[meeting.weekday]}
          </Txt>
        ) : null}
        <Txt variant="captionMedium" color="primary" style={{ marginTop: showDay ? 2 : 0 }}>
          {formatMinute(meeting.startMinute)}
        </Txt>
      </View>

      <View style={{ flex: 1 }}>
        <Txt variant="bodyMedium" numberOfLines={2}>
          {meeting.name}
        </Txt>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(1), marginTop: 3 }}>
          <Ionicons
            name={
              meeting.venue === 'virtual'
                ? 'videocam-outline'
                : meeting.venue === 'hybrid'
                  ? 'git-merge-outline'
                  : 'location-outline'
            }
            size={13}
            color={c.textFaint}
          />
          <Txt variant="caption" color="textMuted" numberOfLines={1} style={{ flex: 1 }}>
            {where}
          </Txt>
        </View>

        {codes.length > 0 ? (
          <View style={{ flexDirection: 'row', gap: space(1.5), marginTop: space(2), flexWrap: 'wrap' }}>
            {meeting.venue === 'hybrid' ? <Pill label="Hybrid" tone="primary" /> : null}
            {codes.map((code) => (
              <Pill key={code} label={fallbackLabel(code)} />
            ))}
          </View>
        ) : null}
      </View>

      <View style={{ alignItems: 'flex-end', justifyContent: 'space-between' }}>
        {onToggleFavourite ? (
          <Pressable
            onPress={onToggleFavourite}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={favourite ? 'Remove from saved meetings' : 'Save this meeting'}
          >
            <Ionicons
              name={favourite ? 'bookmark' : 'bookmark-outline'}
              size={19}
              color={favourite ? c.primary : c.textFaint}
            />
          </Pressable>
        ) : (
          <View />
        )}
        {meeting.distanceKm !== null ? (
          <Txt variant="micro" color="textFaint" style={{ marginTop: space(2) }}>
            {formatDistance(meeting.distanceKm, units)}
          </Txt>
        ) : null}
      </View>
    </Pressable>
  );
}

/** Sticky-ish day header used when results are grouped by weekday. */
export function DayHeader({ weekday }: { weekday: number }) {
  const { c } = useTheme();
  return (
    <View
      style={{
        backgroundColor: c.canvas,
        paddingTop: space(5),
        paddingBottom: space(2),
      }}
    >
      <Txt variant="eyebrow" color="textFaint" uppercase>
        {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][weekday]}
      </Txt>
      <View style={{ height: 1, backgroundColor: c.border, marginTop: space(2), borderRadius: radius.pill }} />
    </View>
  );
}
