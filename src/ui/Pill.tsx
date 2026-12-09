import { Pressable, View } from 'react-native';

import { radius, space } from '../theme/theme';
import { useTheme } from '../theme/useTheme';
import { Txt } from './Txt';

type Tone = 'neutral' | 'primary' | 'gold' | 'success' | 'danger';

export function Pill({ label, tone = 'neutral' }: { label: string; tone?: Tone }) {
  const { c } = useTheme();
  const skin = {
    neutral: { bg: c.surfaceAlt, fg: c.textMuted },
    primary: { bg: c.primarySoft, fg: c.primary },
    gold: { bg: c.goldSoft, fg: c.gold },
    success: { bg: c.successSoft, fg: c.success },
    danger: { bg: c.dangerSoft, fg: c.danger },
  }[tone];

  return (
    <View
      style={{
        backgroundColor: skin.bg,
        borderRadius: radius.pill,
        paddingHorizontal: space(2.5),
        paddingVertical: space(1),
      }}
    >
      <Txt variant="micro" style={{ color: skin.fg }}>
        {label}
      </Txt>
    </View>
  );
}

/** Selectable filter chip. */
export function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: selected ? c.primary : c.surface,
        borderColor: selected ? c.primary : c.borderStrong,
        borderWidth: 1,
        borderRadius: radius.pill,
        paddingHorizontal: space(3.5),
        paddingVertical: space(2),
        opacity: pressed ? 0.75 : 1,
      })}
    >
      <Txt variant="captionMedium" style={{ color: selected ? c.onPrimary : c.text }}>
        {label}
      </Txt>
    </Pressable>
  );
}
