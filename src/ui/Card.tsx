import type { ReactNode } from 'react';
import { Pressable, View, type ViewStyle } from 'react-native';

import { radius, shadow, space } from '../theme/theme';
import { useTheme } from '../theme/useTheme';

type Props = {
  children: ReactNode;
  onPress?: () => void;
  /** `flat` drops the shadow for dense lists. `deep` is the teal hero panel. */
  tone?: 'default' | 'flat' | 'deep' | 'soft';
  style?: ViewStyle;
  padded?: boolean;
};

export function Card({ children, onPress, tone = 'default', style, padded = true }: Props) {
  const { c, isDark } = useTheme();

  const backgrounds: Record<NonNullable<Props['tone']>, string> = {
    default: c.surface,
    flat: c.surface,
    deep: c.deep,
    soft: c.primarySoft,
  };

  const base: ViewStyle = {
    backgroundColor: backgrounds[tone],
    borderRadius: radius.lg,
    padding: padded ? space(4) : 0,
    borderWidth: tone === 'deep' ? 0 : 1,
    borderColor: c.border,
    ...(tone === 'default' && !isDark ? shadow.card : null),
  };

  if (!onPress) return <View style={[base, style]}>{children}</View>;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [base, pressed && { opacity: 0.9, transform: [{ scale: 0.995 }] }, style]}
    >
      {children}
    </Pressable>
  );
}
