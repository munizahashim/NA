import { Text, type TextProps, type TextStyle } from 'react-native';

import { type Colors, type as typeScale } from '../theme/theme';
import { useTheme } from '../theme/useTheme';

type Variant = keyof typeof typeScale;

type Props = TextProps & {
  variant?: Variant;
  /** Any key from the palette, so callers never hardcode hex. */
  color?: keyof Colors;
  center?: boolean;
  uppercase?: boolean;
};

export function Txt({
  variant = 'body',
  color = 'text',
  center,
  uppercase,
  style,
  ...rest
}: Props) {
  const { c } = useTheme();
  const base = typeScale[variant] as TextStyle;
  return (
    <Text
      {...rest}
      style={[
        base,
        { color: c[color] },
        center && { textAlign: 'center' },
        uppercase && { textTransform: 'uppercase' },
        style,
      ]}
    />
  );
}
