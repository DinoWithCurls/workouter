import { useColorScheme } from 'react-native';

import { ColorScheme, darkScheme, lightScheme, motion, shape, spacing, type } from './md3';

export type Theme = {
  colors: ColorScheme;
  shape: typeof shape;
  spacing: typeof spacing;
  type: typeof type;
  motion: typeof motion;
  dark: boolean;
};

/** Follows the system light/dark preference, per the design decision. */
export function useTheme(): Theme {
  const scheme = useColorScheme();
  const dark = scheme === 'dark';

  return {
    colors: dark ? darkScheme : lightScheme,
    shape,
    spacing,
    type,
    motion,
    dark,
  };
}
