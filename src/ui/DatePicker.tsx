import { Ionicons } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';

import {
  addDays,
  addMonths,
  compareCivil,
  daysInMonth,
  formatLong,
  todayCivil,
  weekdayOf,
  type Civil,
} from '../lib/civilDate';
import { radius, space } from '../theme/theme';
import { useTheme } from '../theme/useTheme';
import { Txt } from './Txt';

/**
 * Calendar month picker for the clean date.
 *
 * Deliberately not the platform date-time picker. A clean date is a calendar day
 * with no time and no timezone (see `src/lib/civilDate.ts`); the native picker
 * hands back a `Date`, which carries both and is precisely how the off-by-one bug
 * gets in. This works in {y, m, d} throughout.
 *
 * Future dates are unselectable — there is no such thing as clean time you have
 * not lived yet.
 */
export function DatePicker({
  value,
  onChange,
  /** Nothing before this is selectable. Defaults to 60 years back. */
  earliest,
}: {
  value: Civil;
  onChange: (next: Civil) => void;
  earliest?: Civil;
}) {
  const { c } = useTheme();
  const today = todayCivil();
  const floor = earliest ?? { y: today.y - 60, m: 1, d: 1 };

  const monthStart: Civil = { y: value.y, m: value.m, d: 1 };
  const leadingBlanks = weekdayOf(monthStart);
  const total = daysInMonth(value.y, value.m);

  const canGoBack = compareCivil(addMonths(monthStart, -1), floor) >= 0;
  const canGoForward = compareCivil(monthStart, { y: today.y, m: today.m, d: 1 }) < 0;

  const cells: Array<Civil | null> = [
    ...Array.from({ length: leadingBlanks }, () => null),
    ...Array.from({ length: total }, (_, i) => ({ y: value.y, m: value.m, d: i + 1 })),
  ];

  return (
    <View>
      {/* ------------------------------------------------------------- month nav */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: space(4),
        }}
      >
        <NavButton
          icon="chevron-back"
          disabled={!canGoBack}
          onPress={() => onChange(clampToMonth(addMonths(value, -1), value.d))}
        />
        <Txt variant="bodyMedium">
          {new Date(Date.UTC(value.y, value.m - 1, 1)).toLocaleDateString('en-US', {
            month: 'long',
            year: 'numeric',
            timeZone: 'UTC',
          })}
        </Txt>
        <NavButton
          icon="chevron-forward"
          disabled={!canGoForward}
          onPress={() => onChange(clampToMonth(addMonths(value, 1), value.d))}
        />
      </View>

      <View style={{ flexDirection: 'row', marginBottom: space(2) }}>
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((label, i) => (
          <View key={i} style={{ flex: 1, alignItems: 'center' }}>
            <Txt variant="micro" color="textFaint">
              {label}
            </Txt>
          </View>
        ))}
      </View>

      {/* ---------------------------------------------------------------- grid */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {cells.map((cell, i) => {
          if (!cell) return <View key={`blank-${i}`} style={{ width: `${100 / 7}%`, height: 44 }} />;

          const selected = compareCivil(cell, value) === 0;
          const isToday = compareCivil(cell, today) === 0;
          const disabled = compareCivil(cell, today) > 0 || compareCivil(cell, floor) < 0;

          return (
            <View key={cell.d} style={{ width: `${100 / 7}%`, height: 44, padding: 2 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={formatLong(cell)}
                accessibilityState={{ selected, disabled }}
                disabled={disabled}
                onPress={() => onChange(cell)}
                style={{
                  flex: 1,
                  borderRadius: radius.md,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: selected ? c.primary : 'transparent',
                  borderWidth: !selected && isToday ? 1 : 0,
                  borderColor: c.borderStrong,
                  opacity: disabled ? 0.25 : 1,
                }}
              >
                <Txt
                  variant="caption"
                  style={{ color: selected ? c.onPrimary : c.text, fontWeight: selected ? '700' : '400' }}
                >
                  {cell.d}
                </Txt>
              </Pressable>
            </View>
          );
        })}
      </View>

      {/* ------------------------------------------------------------ shortcuts */}
      <View style={{ flexDirection: 'row', gap: space(2), marginTop: space(4), flexWrap: 'wrap' }}>
        {[
          { label: 'Today', to: today },
          { label: 'Yesterday', to: addDays(today, -1) },
          { label: '1 week ago', to: addDays(today, -7) },
          { label: '30 days ago', to: addDays(today, -30) },
        ].map((shortcut) => (
          <Pressable
            key={shortcut.label}
            onPress={() => onChange(shortcut.to)}
            style={{
              paddingHorizontal: space(3),
              paddingVertical: space(2),
              borderRadius: radius.pill,
              backgroundColor: c.surfaceAlt,
            }}
          >
            <Txt variant="micro" color="textMuted">
              {shortcut.label}
            </Txt>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function NavButton({
  icon,
  onPress,
  disabled,
}: {
  icon: 'chevron-back' | 'chevron-forward';
  onPress: () => void;
  disabled: boolean;
}) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      style={{
        width: 36,
        height: 36,
        borderRadius: radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: c.surfaceAlt,
        opacity: disabled ? 0.3 : 1,
      }}
    >
      <Ionicons name={icon} size={18} color={c.textMuted} />
    </Pressable>
  );
}

/** Keeps the selected day valid when moving to a shorter month. */
function clampToMonth(target: Civil, preferredDay: number): Civil {
  return { ...target, d: Math.min(preferredDay, daysInMonth(target.y, target.m)) };
}
