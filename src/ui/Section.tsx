import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { space } from '../theme/theme';
import { useTheme } from '../theme/useTheme';
import { Txt } from './Txt';

export function Section({
  title,
  action,
  onAction,
  children,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
  children: ReactNode;
}) {
  return (
    <View style={{ marginTop: space(7) }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: space(3),
        }}
      >
        <Txt variant="eyebrow" color="textFaint" uppercase>
          {title}
        </Txt>
        {action && onAction ? (
          <Pressable onPress={onAction} hitSlop={8}>
            <Txt variant="captionMedium" color="primary">
              {action}
            </Txt>
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

/** Tappable row with leading icon, title, optional subtitle, trailing chevron. */
export function ListRow({
  icon,
  title,
  subtitle,
  onPress,
  trailing,
  tone = 'primary',
  last,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  trailing?: ReactNode;
  tone?: 'primary' | 'danger' | 'muted';
  last?: boolean;
}) {
  const { c } = useTheme();
  const iconColor = { primary: c.primary, danger: c.danger, muted: c.textMuted }[tone];

  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: space(3),
        paddingVertical: space(3.5),
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: c.border,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      {icon ? <Ionicons name={icon} size={22} color={iconColor} style={{ width: 26 }} /> : null}
      <View style={{ flex: 1 }}>
        <Txt variant="bodyMedium">{title}</Txt>
        {subtitle ? (
          <Txt variant="caption" color="textMuted" style={{ marginTop: 2 }}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      {trailing ?? (onPress ? <Ionicons name="chevron-forward" size={18} color={c.textFaint} /> : null)}
    </Pressable>
  );
}

export function Empty({
  icon,
  title,
  body,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
}) {
  const { c } = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: space(12), paddingHorizontal: space(6) }}>
      <Ionicons name={icon} size={40} color={c.textFaint} />
      <Txt variant="title3" center style={{ marginTop: space(3) }}>
        {title}
      </Txt>
      <Txt variant="caption" color="textMuted" center style={{ marginTop: space(2) }}>
        {body}
      </Txt>
    </View>
  );
}
