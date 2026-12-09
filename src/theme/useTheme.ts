import { useColorScheme } from 'react-native';

import { palettes, type Colors, type ColorScheme } from './theme';

export type Theme = {
  scheme: ColorScheme;
  c: Colors;
  isDark: boolean;
};

export function useTheme(): Theme {
  const scheme: ColorScheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return { scheme, c: palettes[scheme], isDark: scheme === 'dark' };
}
