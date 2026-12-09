import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';

import { breakdownAddsDetail, type CleanTime } from '../lib/cleanTime';
import { formatMedium } from '../lib/civilDate';
import { radius, space } from '../theme/theme';
import { useTheme } from '../theme/useTheme';
import { Txt } from './Txt';

/**
 * The number, big, on a deep teal panel.
 *
 * This is the first thing on the first screen because it is the reason most
 * people open a recovery app at all. Everything else on Today is secondary to it.
 */
export function CleanTimeHero({ cleanTime }: { cleanTime: CleanTime }) {
  const { c } = useTheme();

  return (
    <View
      style={{
        backgroundColor: c.deep,
        borderRadius: radius.xl,
        padding: space(6),
        paddingTop: space(7),
      }}
    >
      <Txt variant="eyebrow" uppercase style={{ color: 'rgba(255,255,255,0.62)' }}>
        Clean time
      </Txt>

      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space(2), marginTop: space(2) }}>
        <Txt variant="hero" style={{ color: '#FFFFFF' }}>
          {cleanTime.days.toLocaleString()}
        </Txt>
        <Txt variant="title3" style={{ color: 'rgba(255,255,255,0.75)' }}>
          {cleanTime.days === 1 ? 'day' : 'days'}
        </Txt>
      </View>

      {breakdownAddsDetail(cleanTime) ? (
        <Txt variant="body" style={{ color: 'rgba(255,255,255,0.82)', marginTop: space(1) }}>
          {cleanTime.breakdown}
        </Txt>
      ) : null}

      <View
        style={{
          height: 1,
          backgroundColor: 'rgba(255,255,255,0.14)',
          marginVertical: space(5),
        }}
      />

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
        <Ionicons name="flag-outline" size={15} color="rgba(255,255,255,0.62)" />
        <Txt variant="caption" style={{ color: 'rgba(255,255,255,0.62)' }}>
          Since {formatMedium(cleanTime.start)}
        </Txt>
      </View>

      {cleanTime.next ? <NextUp cleanTime={cleanTime} /> : null}
    </View>
  );
}

function NextUp({ cleanTime }: { cleanTime: CleanTime }) {
  const next = cleanTime.next;
  if (!next) return null;

  const daysAway = next.daysUntil;
  const label =
    daysAway === 0
      ? 'today'
      : daysAway === 1
        ? 'tomorrow'
        : `in ${daysAway} days`;

  return (
    <View style={{ marginTop: space(4) }}>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          marginBottom: space(2),
        }}
      >
        <Txt variant="captionMedium" style={{ color: 'rgba(255,255,255,0.9)' }}>
          Next: {next.milestone.label}
        </Txt>
        <Txt variant="caption" style={{ color: 'rgba(255,255,255,0.62)' }}>
          {label}
        </Txt>
      </View>

      <View
        style={{
          height: 6,
          borderRadius: radius.pill,
          backgroundColor: 'rgba(255,255,255,0.16)',
          overflow: 'hidden',
        }}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: Math.round(cleanTime.progressToNext * 100) }}
      >
        <View
          style={{
            width: `${Math.max(2, cleanTime.progressToNext * 100)}%`,
            height: '100%',
            backgroundColor: '#FFFFFF',
            borderRadius: radius.pill,
          }}
        />
      </View>
    </View>
  );
}
