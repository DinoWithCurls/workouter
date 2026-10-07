/**
 * The palettes: three looks x two schemes, and in Day colour one palette per day type.
 *
 * Colour is data. Components never write a hex; they use semantic Tailwind names
 * (`bg-ground`, `text-ink-muted`, `bg-action`) that resolve to CSS variables set at
 * runtime from this file, which is what lets the look be switched.
 *
 * Values are `R G B` triplets, space-separated and without `rgb()`, so Tailwind can
 * apply its own alpha via `rgb(var(--x) / <alpha-value>)`.
 */

export const LOOKS = ['floor', 'day', 'ledger'] as const;
export type Look = (typeof LOOKS)[number];

export type Scheme = 'light' | 'dark';

/** What the lifter picks in Settings. 'system' follows the phone. */
export const SCHEME_PREFERENCES = ['system', 'light', 'dark'] as const;
export type SchemePreference = (typeof SCHEME_PREFERENCES)[number];

/** The day type on screen. Only Day colour uses it; every other look ignores it. */
export type DayTint = 'neutral' | 'push' | 'pull' | 'legs';

export const LOOK_LABELS: Record<Look, string> = {
  floor: 'Floor',
  day: 'Day colour',
  ledger: 'Ledger',
};

export type PaletteSlots = {
  /** Screen background. */
  ground: string;
  /** Cards, sheets, wheels, fields. */
  surface: string;
  /** Logged-set beads, pressed chips, the "planned sets done" Log button. */
  surfaceStrong: string;
  /** Text, icons, outlines. */
  ink: string;
  /** Secondary text, labels, inactive tabs. */
  inkMuted: string;
  /** Disabled, rest day, the wheel arrows. Never body text. */
  inkFaint: string;
  /** Dividers, empty bead outlines, progress tracks. */
  rule: string;
  /** The one thing to press: Log set, Resume, primary buttons. Also the live set. */
  action: string;
  /** Text on `action`. */
  actionInk: string;
  /** Anything that differs from the plan: a changed load, off-plan, a failure. */
  changed: string;
  /** The coach's notes and the first-run body text. */
  note: string;
  /** Equipment strokes in movement diagrams (the body is drawn in `ink`). */
  diagramGear: string;
};

const FLOOR: Record<Scheme, PaletteSlots> = {
  dark: {
    ground: '17 19 21',
    surface: '27 30 33',
    surfaceStrong: '42 46 50',
    ink: '242 242 238',
    inkMuted: '160 164 168',
    inkFaint: '107 112 117',
    rule: '42 46 50',
    action: '242 205 60',
    actionInk: '17 19 21',
    changed: '239 138 114',
    note: '214 215 211',
    diagramGear: '242 205 60',
  },
  light: {
    ground: '243 243 239',
    surface: '230 230 224',
    surfaceStrong: '214 214 207',
    ink: '18 20 22',
    inkMuted: '85 89 94',
    inkFaint: '138 142 147',
    rule: '214 214 208',
    action: '235 189 31',
    actionInk: '18 20 22',
    changed: '176 68 41',
    note: '44 47 51',
    diagramGear: '138 109 0',
  },
};

const LEDGER: Record<Scheme, PaletteSlots> = {
  light: {
    ground: '244 241 233',
    surface: '235 230 218',
    surfaceStrong: '224 217 201',
    ink: '27 26 23',
    inkMuted: '100 95 85',
    inkFaint: '163 157 143',
    rule: '214 207 192',
    action: '27 26 23',
    actionInk: '244 241 233',
    changed: '164 71 42',
    note: '27 26 23',
    diagramGear: '139 132 117',
  },
  dark: {
    ground: '23 22 19',
    surface: '34 32 28',
    surfaceStrong: '46 43 38',
    ink: '236 231 220',
    inkMuted: '162 155 141',
    inkFaint: '108 102 91',
    rule: '56 53 47',
    action: '236 231 220',
    actionInk: '23 22 19',
    changed: '224 130 95',
    note: '236 231 220',
    diagramGear: '143 135 120',
  },
};

/**
 * Day colour. The prototype writes these in OKLCH with one hue per day type (push 30,
 * pull 255, legs 150; neutral is the pull hue at 30% chroma); these are its sRGB
 * values.
 */
const DAY: Record<Scheme, Record<DayTint, PaletteSlots>> = {
  light: {
    neutral: {
      ground: '241 244 247',
      surface: '252 253 253',
      surfaceStrong: '222 227 234',
      ink: '26 37 50',
      inkMuted: '80 92 108',
      inkFaint: '136 147 162',
      rule: '216 219 223',
      action: '46 105 178',
      actionInk: '255 255 255',
      changed: '164 94 0',
      note: '43 54 69',
      diagramGear: '46 105 178',
    },
    push: {
      ground: '254 240 237',
      surface: '255 252 251',
      surfaceStrong: '250 219 213',
      ink: '49 31 27',
      inkMuted: '107 85 81',
      inkFaint: '161 141 137',
      rule: '232 214 211',
      action: '167 70 57',
      actionInk: '255 255 255',
      changed: '164 94 0',
      note: '68 48 44',
      diagramGear: '167 70 57',
    },
    pull: {
      ground: '236 244 254',
      surface: '251 253 255',
      surfaceStrong: '212 229 251',
      ink: '26 37 50',
      inkMuted: '80 92 108',
      inkFaint: '136 147 162',
      rule: '210 220 232',
      action: '46 105 178',
      actionInk: '255 255 255',
      changed: '164 94 0',
      note: '43 54 69',
      diagramGear: '46 105 178',
    },
    legs: {
      ground: '236 247 238',
      surface: '251 254 251',
      surfaceStrong: '211 234 215',
      ink: '25 40 28',
      inkMuted: '79 96 82',
      inkFaint: '136 151 138',
      rule: '210 223 212',
      action: '29 125 62',
      actionInk: '255 255 255',
      changed: '164 94 0',
      note: '42 58 45',
      diagramGear: '29 125 62',
    },
  },
  dark: {
    neutral: {
      ground: '18 20 23',
      surface: '27 30 34',
      surfaceStrong: '41 46 53',
      ink: '230 236 243',
      inkMuted: '170 181 196',
      inkFaint: '113 123 137',
      rule: '45 49 53',
      action: '129 180 246',
      actionInk: '8 18 31',
      changed: '240 170 99',
      note: '206 213 222',
      diagramGear: '129 180 246',
    },
    push: {
      ground: '30 15 13',
      surface: '43 25 22',
      surfaceStrong: '66 37 32',
      ink: '243 232 230',
      inkMuted: '196 175 171',
      inkFaint: '137 117 114',
      rule: '62 43 39',
      action: '239 150 135',
      actionInk: '29 12 10',
      changed: '240 170 99',
      note: '222 209 206',
      diagramGear: '239 150 135',
    },
    pull: {
      ground: '12 20 31',
      surface: '20 31 44',
      surfaceStrong: '30 47 68',
      ink: '230 236 243',
      inkMuted: '170 181 196',
      inkFaint: '113 123 137',
      rule: '38 49 63',
      action: '129 180 246',
      actionInk: '8 18 31',
      changed: '240 170 99',
      note: '206 213 222',
      diagramGear: '129 180 246',
    },
    legs: {
      ground: '11 23 14',
      surface: '20 34 22',
      surfaceStrong: '28 52 34',
      ink: '230 238 231',
      inkMuted: '170 185 172',
      inkFaint: '112 127 115',
      rule: '37 53 40',
      action: '124 197 140',
      actionInk: '7 21 10',
      changed: '240 170 99',
      note: '206 215 207',
      diagramGear: '124 197 140',
    },
  },
};

/** Floor and Ledger ignore the tint. */
export function palette(look: Look, scheme: Scheme, tint: DayTint = 'neutral'): PaletteSlots {
  if (look === 'floor') return FLOOR[scheme];
  if (look === 'ledger') return LEDGER[scheme];
  return DAY[scheme][tint];
}

/**
 * A slot as a colour string React Native can parse, for the places a class name
 * cannot reach (`react-native-svg` strokes, the native tab bar, `placeholderTextColor`).
 * The commas matter: triplets are stored space-separated for Tailwind, which RN's
 * parser rejects. Use a semantic class name wherever one works.
 */
export const paletteColor = (
  look: Look,
  scheme: Scheme,
  slot: keyof PaletteSlots,
  tint: DayTint = 'neutral',
) => `rgb(${palette(look, scheme, tint)[slot].split(' ').join(', ')})`;

/** CSS variable name for a slot, e.g. `actionInk` → `--action-ink`. */
export const cssVarName = (slot: keyof PaletteSlots): string =>
  `--${slot.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;

/** A palette as the `{ '--ground': '17 19 21', ... }` map NativeWind's `vars()` wants. */
export function paletteVars(
  look: Look,
  scheme: Scheme,
  tint: DayTint = 'neutral',
): Record<string, string> {
  const p = palette(look, scheme, tint);
  return Object.fromEntries(
    (Object.keys(p) as (keyof PaletteSlots)[]).map((slot) => [cssVarName(slot), p[slot]]),
  );
}
