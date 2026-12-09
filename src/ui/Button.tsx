import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { ActivityIndicator, Pressable, View, type ViewStyle } from 'react-native';

import { radius, space } from '../theme/theme';
import { useTheme } from '../theme/useTheme';
import { Txt } from './Txt';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'md' | 'lg';

type Props = {
  label: string;
  onPress: () => void;
  variant?: Variant;
  size?: Size;
  icon?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
  loading?: boolean;
  full?: boolean;
  style?: ViewStyle;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  disabled,
  loading,
  full = true,
  style,
}: Props) {
  const { c } = useTheme();

  const skin = {
    primary: { bg: c.primary, fg: c.onPrimary, border: 'transparent' },
    secondary: { bg: c.surface, fg: c.primary, border: c.borderStrong },
    ghost: { bg: 'transparent', fg: c.primary, border: 'transparent' },
    danger: { bg: c.danger, fg: '#FFFFFF', border: 'transparent' },
  }[variant];

  const height = size === 'lg' ? 56 : 48;
  const inactive = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive }}
      disabled={inactive}
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      style={({ pressed }) => [
        {
          height,
          borderRadius: radius.pill,
          backgroundColor: skin.bg,
          borderWidth: variant === 'secondary' ? 1 : 0,
          borderColor: skin.border,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: space(2),
          paddingHorizontal: space(6),
          alignSelf: full ? 'stretch' : 'flex-start',
          opacity: inactive ? 0.45 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={skin.fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={19} color={skin.fg} /> : null}
          <Txt variant={size === 'lg' ? 'title3' : 'bodyMedium'} style={{ color: skin.fg }}>
            {label}
          </Txt>
        </>
      )}
    </Pressable>
  );
}

/** Circular icon-only button. Used in the crisis screen and list rows. */
export function IconButton({
  icon,
  onPress,
  label,
  tone = 'primary',
}: {
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  label: string;
  tone?: 'primary' | 'muted' | 'danger';
}) {
  const { c } = useTheme();
  const colors = {
    primary: { bg: c.primarySoft, fg: c.primary },
    muted: { bg: c.surfaceAlt, fg: c.textMuted },
    danger: { bg: c.dangerSoft, fg: c.danger },
  }[tone];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
    >
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: radius.pill,
          backgroundColor: colors.bg,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name={icon} size={21} color={colors.fg} />
      </View>
    </Pressable>
  );
}
