import { ImageStyle, StyleSheet, TextStyle, useColorScheme, ViewStyle } from 'react-native';

import { ColorScheme, darkScheme, lightScheme, motion, shape, spacing, type } from './md3';

export type Theme = {
  colors: ColorScheme;
  shape: typeof shape;
  spacing: typeof spacing;
  type: typeof type;
  motion: typeof motion;
  dark: boolean;
};

const themes = {
  light: { colors: lightScheme, shape, spacing, type, motion, dark: false } as Theme,
  dark: { colors: darkScheme, shape, spacing, type, motion, dark: true } as Theme,
};

/**
 * Follows the system light/dark preference, per the design decision.
 *
 * The two themes are constants, so the identity is stable across renders — a
 * fresh object here would defeat every memo downstream.
 */
export function useTheme(): Theme {
  return themes[useColorScheme() === 'dark' ? 'dark' : 'light'];
}

type NamedStyles<T> = { [P in keyof T]: ViewStyle | TextStyle | ImageStyle };

/**
 * Builds a component's stylesheet from the theme once per scheme.
 *
 * The alternative — `style={[styles.card, { backgroundColor: colors.surface }]}` —
 * allocates a new object on every render of every element, which defeats any memo
 * above it. There are exactly two themes, so both are built eagerly and cached.
 *
 * Styles that vary with runtime state (pressed, selected, logged) belong in named
 * variants here and get composed at the call site, not rebuilt inline.
 */
export function makeStyles<T extends NamedStyles<T> | NamedStyles<Record<string, unknown>>>(
  build: (theme: Theme) => T & NamedStyles<T>,
): () => T {
  const light = StyleSheet.create(build(themes.light));
  const dark = StyleSheet.create(build(themes.dark));

  return function useStyles(): T {
    return useTheme().dark ? dark : light;
  };
}
