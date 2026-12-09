import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';

import { formatLong } from '../src/lib/civilDate';
import { milestoneProgress } from '../src/lib/milestones';
import { useApp } from '../src/store/AppProvider';
import { radius, space } from '../src/theme/theme';
import { useTheme } from '../src/theme/useTheme';
import { Card } from '../src/ui/Card';
import { Screen } from '../src/ui/Screen';
import { Empty } from '../src/ui/Section';
import { Txt } from '../src/ui/Txt';

/**
 * Milestone timeline.
 *
 * Reached and upcoming milestones on one continuous line, with real dates. Seeing
 * the exact date a milestone lands on is more use than a countdown — it is
 * something you can plan a meeting around.
 */
export default function MilestonesScreen() {
  const { c } = useTheme();
  const { cleanTime, today } = useApp();

  if (!cleanTime) {
    return (
      <Screen>
        <Empty
          icon="ribbon-outline"
          title="No clean date set"
          body="Set your clean date and your milestones will be laid out here with the exact date each one lands."
        />
      </Screen>
    );
  }

  const items = milestoneProgress(cleanTime.start, today);

  return (
    <Screen>
      <Txt variant="caption" color="textMuted" style={{ marginTop: space(2) }}>
        Clean since {formatLong(cleanTime.start)} · day {cleanTime.days.toLocaleString()}
      </Txt>

      <View style={{ marginTop: space(6) }}>
        {items.map((item, i) => {
          const isNext = !item.reached && items[i - 1]?.reached !== false;
          const last = i === items.length - 1;

          return (
            <View key={item.milestone.id} style={{ flexDirection: 'row', gap: space(4) }}>
              {/* Timeline rail */}
              <View style={{ alignItems: 'center', width: 24 }}>
                <View
                  style={{
                    width: 20,
                    height: 20,
                    borderRadius: radius.pill,
                    backgroundColor: item.reached ? c.primary : c.surface,
                    borderWidth: item.reached ? 0 : 2,
                    borderColor: isNext ? c.primary : c.borderStrong,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {item.reached ? <Ionicons name="checkmark" size={12} color={c.onPrimary} /> : null}
                </View>
                {!last ? (
                  <View
                    style={{
                      flex: 1,
                      width: 2,
                      backgroundColor: item.reached ? c.primary : c.border,
                      minHeight: 40,
                    }}
                  />
                ) : null}
              </View>

              <View style={{ flex: 1, paddingBottom: space(6) }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
                  <Txt variant="bodyMedium" color={item.reached ? 'text' : 'textMuted'}>
                    {item.milestone.label}
                  </Txt>
                  {item.daysUntil === 0 ? (
                    <View
                      style={{
                        backgroundColor: c.goldSoft,
                        paddingHorizontal: space(2),
                        paddingVertical: 2,
                        borderRadius: radius.pill,
                      }}
                    >
                      <Txt variant="micro" style={{ color: c.gold }}>
                        TODAY
                      </Txt>
                    </View>
                  ) : null}
                </View>

                <Txt variant="caption" color="textFaint" style={{ marginTop: 2 }}>
                  {formatLong(item.date)}
                  {item.reached
                    ? ''
                    : ` · ${item.daysUntil} day${item.daysUntil === 1 ? '' : 's'} away`}
                  {item.milestone.color ? ` · ${item.milestone.color.toLowerCase()} keytag` : ''}
                </Txt>

                {(item.reached && i === items.filter((x) => x.reached).length - 1) ||
                item.daysUntil === 0 ? (
                  <Card tone="soft" style={{ marginTop: space(3) }}>
                    <Txt variant="reading">{item.milestone.note}</Txt>
                  </Card>
                ) : null}
              </View>
            </View>
          );
        })}
      </View>

      <Txt variant="micro" color="textFaint">
        Keytag colours are the ones traditionally handed out in meetings. This app is not affiliated
        with any fellowship — see Settings.
      </Txt>
    </Screen>
  );
}
