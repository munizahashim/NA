import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { space } from '../theme/theme';
import { useTheme } from '../theme/useTheme';

type Props = {
  /** Optional so a screen can render an empty shell while it loads. */
  children?: ReactNode;
  /** Set false when the child is its own FlatList/scroller. */
  scroll?: boolean;
  /** Skip horizontal padding for edge-to-edge content. */
  bleed?: boolean;
  style?: ViewStyle;
  /** Extra bottom room so the tab bar never covers the last row. */
  bottomInset?: number;
};

export function Screen({ children, scroll = true, bleed, style, bottomInset = space(6) }: Props) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();

  const inner: ViewStyle = {
    paddingHorizontal: bleed ? 0 : space(4),
    paddingBottom: insets.bottom + bottomInset,
  };

  if (!scroll) {
    return (
      <View style={[styles.fill, { backgroundColor: c.canvas }, inner, style]}>{children}</View>
    );
  }

  return (
    <ScrollView
      style={[styles.fill, { backgroundColor: c.canvas }]}
      contentContainerStyle={[inner, style]}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
