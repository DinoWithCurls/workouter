/**
 * Material 3 tonal palettes generated from the cobalt seed #2563EB.
 *
 * `tertiary` is deliberately overridden to amber rather than the hue MD3 would
 * derive from the seed: it is only ever used for the knee-caution flag, and it
 * has to stay unmistakably distinct from `error` (a real failure) and `primary`
 * (a logged set).
 */

export type ColorScheme = {
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;

  secondary: string;
  onSecondary: string;
  secondaryContainer: string;
  onSecondaryContainer: string;

  tertiary: string;
  onTertiary: string;
  tertiaryContainer: string;
  onTertiaryContainer: string;

  error: string;
  onError: string;
  errorContainer: string;
  onErrorContainer: string;

  background: string;
  onBackground: string;
  surface: string;
  onSurface: string;
  onSurfaceVariant: string;

  surfaceContainerLowest: string;
  surfaceContainerLow: string;
  surfaceContainer: string;
  surfaceContainerHigh: string;
  surfaceContainerHighest: string;

  outline: string;
  outlineVariant: string;

  scrim: string;
};

export const lightScheme: ColorScheme = {
  primary: '#2B5CCC',
  onPrimary: '#FFFFFF',
  primaryContainer: '#D9E2FF',
  onPrimaryContainer: '#001947',

  secondary: '#575E71',
  onSecondary: '#FFFFFF',
  secondaryContainer: '#DCE2F9',
  onSecondaryContainer: '#141B2C',

  tertiary: '#7A5900',
  onTertiary: '#FFFFFF',
  tertiaryContainer: '#FFDF9B',
  onTertiaryContainer: '#261A00',

  error: '#BA1A1A',
  onError: '#FFFFFF',
  errorContainer: '#FFDAD6',
  onErrorContainer: '#410002',

  background: '#F8F9FF',
  onBackground: '#1A1B21',
  surface: '#F8F9FF',
  onSurface: '#1A1B21',
  onSurfaceVariant: '#44464F',

  surfaceContainerLowest: '#FFFFFF',
  surfaceContainerLow: '#F2F3FA',
  surfaceContainer: '#ECEEF4',
  surfaceContainerHigh: '#E6E8EE',
  surfaceContainerHighest: '#E1E2E9',

  outline: '#74777F',
  outlineVariant: '#C4C6D0',

  scrim: '#000000',
};

export const darkScheme: ColorScheme = {
  primary: '#AEC6FF',
  onPrimary: '#002E6A',
  primaryContainer: '#0B3E96',
  onPrimaryContainer: '#D9E2FF',

  secondary: '#BFC6DC',
  onSecondary: '#293042',
  secondaryContainer: '#3F4759',
  onSecondaryContainer: '#DCE2F9',

  tertiary: '#F5C24C',
  onTertiary: '#412D00',
  tertiaryContainer: '#5C4200',
  onTertiaryContainer: '#FFDF9B',

  error: '#FFB4AB',
  onError: '#690005',
  errorContainer: '#93000A',
  onErrorContainer: '#FFDAD6',

  background: '#101318',
  onBackground: '#E2E2E9',
  surface: '#101318',
  onSurface: '#E2E2E9',
  onSurfaceVariant: '#C4C6D0',

  surfaceContainerLowest: '#0B0E13',
  surfaceContainerLow: '#181C22',
  surfaceContainer: '#1C2027',
  surfaceContainerHigh: '#272A31',
  surfaceContainerHighest: '#32353C',

  outline: '#8E9099',
  outlineVariant: '#44464F',

  scrim: '#000000',
};

/** MD3 shape scale. Cards sit at `xl`, chips at `lg`, toggles at `full`. */
export const shape = {
  none: 0,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 28,
  full: 999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

/**
 * MD3 type scale. Android's system font is Roboto, which is what the MD3 type
 * scale is specified against, so no font loading is needed.
 *
 * Anything showing a weight or a rep count uses a `tabular` variant so digits
 * don't reflow as a stepper changes them.
 */
const tabular = { fontVariant: ['tabular-nums' as const] };

export const type = {
  displayMedium: { fontSize: 45, lineHeight: 52, fontWeight: '400' as const, ...tabular },
  displaySmall: { fontSize: 36, lineHeight: 44, fontWeight: '400' as const, ...tabular },

  headlineMedium: { fontSize: 28, lineHeight: 36, fontWeight: '400' as const },
  headlineSmall: { fontSize: 24, lineHeight: 32, fontWeight: '400' as const },

  titleLarge: { fontSize: 22, lineHeight: 28, fontWeight: '400' as const },
  titleMedium: { fontSize: 16, lineHeight: 24, fontWeight: '500' as const, letterSpacing: 0.15 },
  titleSmall: { fontSize: 14, lineHeight: 20, fontWeight: '500' as const, letterSpacing: 0.1 },

  bodyLarge: { fontSize: 16, lineHeight: 24, fontWeight: '400' as const, letterSpacing: 0.5 },
  bodyMedium: { fontSize: 14, lineHeight: 20, fontWeight: '400' as const, letterSpacing: 0.25 },
  bodySmall: { fontSize: 12, lineHeight: 16, fontWeight: '400' as const, letterSpacing: 0.4 },

  labelLarge: { fontSize: 14, lineHeight: 20, fontWeight: '500' as const, letterSpacing: 0.1 },
  labelMedium: { fontSize: 12, lineHeight: 16, fontWeight: '500' as const, letterSpacing: 0.5 },
  labelSmall: { fontSize: 11, lineHeight: 16, fontWeight: '500' as const, letterSpacing: 0.5 },

  /** Big numerals in the set rows — the only thing on screen you read mid-set. */
  numeral: { fontSize: 24, lineHeight: 30, fontWeight: '500' as const, ...tabular },
} as const;

/** MD3 expressive spring. Used for card expansion and the set-logged pop. */
export const motion = {
  spring: { damping: 18, stiffness: 220, mass: 0.9 },
  springFast: { damping: 15, stiffness: 380, mass: 0.6 },
} as const;
