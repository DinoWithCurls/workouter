/**
 * The four palettes: two colourways × two schemes.
 *
 * **Colour is data.** No component may write a hex — they reference semantic
 * Tailwind names (`bg-ground`, `border-ink`, `bg-action`) which resolve to CSS
 * variables set at runtime from this file. That indirection is the only reason
 * the colourway can be switched at all, and the only reason the choice stays
 * reversible after seeing it on a phone rather than a monitor.
 *
 * Colourway and scheme are **orthogonal axes**. The OS decides light/dark; the
 * person decides Court/Chalk. So there are four palettes here, and each one is
 * authored — none is derived by inverting another. Deriving is exactly how the
 * previous design language ("Tide") ended up unbuildable in dark.
 *
 * Values are `R G B` triplets, space-separated and without `rgb()`, so Tailwind
 * can apply its own alpha via `rgb(var(--x) / <alpha-value>)`.
 */

export const COLOURWAYS = ['court', 'chalk'] as const;
export type Colourway = (typeof COLOURWAYS)[number];

export type Scheme = 'light' | 'dark';

/** Human-facing names for the two-state control. */
export const COLOURWAY_LABELS: Record<Colourway, string> = {
  court: 'Court',
  chalk: 'Chalk',
};

/**
 * The semantic slots. Deliberately few — a language with thirty colour roles is
 * one nobody can hold in their head, and every slot added has to be designed
 * four times.
 */
export type PaletteSlots = {
  /** Page behind the card. In Court this stays a hue in both schemes. */
  ground: string;
  /** The card itself. */
  surface: string;
  /** Outlines, text, and the hard offset shadow. The "ink" of the drawing. */
  ink: string;
  /** Quiet fill for receipt chips and unselected pills. */
  chip: string;
  /** The one thing to press. */
  action: string;
  /** Text/icon sitting on `action`. */
  actionInk: string;
  /** "Now" — the current rung, the selected pill, the live day pip. */
  state: string;
  /** Last week's rung on the ladder. Must never compete with `state`. */
  mark: string;
  /**
   * An empty slot waiting to be filled — the undone segments of the day strip.
   *
   * It exists because it is the only recessive fill that sits on **`ground`**
   * rather than on `surface`. Every other quiet slot here (`chip`, `mark`) is
   * authored against the card, and the day strip is on the sheet's ground: in
   * Court light `mark` is *the same RGB as* `ground`, and the `ink/20` this
   * replaced landed 15/255 away from it. Both vanished.
   */
  track: string;
};

export const PALETTES: Record<Colourway, Record<Scheme, PaletteSlots>> = {
  /**
   * Court — painted sports surfaces. The ground is a *hue* rather than a
   * brightness, which is why the identity survives the light/dark switch instead
   * of evaporating the way a yellow ground would.
   */
  court: {
    light: {
      ground: '31 111 92',
      surface: '244 241 228',
      ink: '16 36 30',
      chip: '224 220 199',
      action: '255 107 53',
      actionInk: '26 12 4',
      state: '255 201 75',
      mark: '31 111 92',
      // Darker than the ground, so an empty segment reads as a recess cut into
      // the court rather than something laid on top of it.
      track: '20 84 69',
    },
    dark: {
      ground: '13 26 23',
      surface: '22 48 42',
      ink: '233 242 236',
      chip: '30 64 56',
      action: '255 107 53',
      actionInk: '26 12 4',
      state: '255 201 75',
      mark: '127 214 184',
      // Lifted off the ground instead: on a near-black ground, cutting downwards
      // has nowhere to go.
      track: '38 66 58',
    },
  },

  /**
   * Chalk — nearly monochrome. Linework and the hard shadow carry the cartoon;
   * colour is reserved entirely for signalling. `action` and `state` are the
   * same red on purpose here: in a one-accent scheme, "press this" and "you are
   * here" are the same idea, and splitting them would need a second hue the
   * language does not have.
   */
  chalk: {
    light: {
      ground: '223 227 230',
      surface: '251 252 252',
      ink: '18 22 25',
      chip: '231 235 238',
      action: '224 47 66',
      actionInk: '255 243 244',
      state: '224 47 66',
      mark: '123 132 140',
      track: '193 199 204',
    },
    dark: {
      ground: '16 20 22',
      surface: '26 32 35',
      ink: '238 242 244',
      chip: '37 45 49',
      action: '255 74 92',
      actionInk: '26 4 7',
      state: '255 74 92',
      mark: '139 149 156',
      track: '48 56 61',
    },
  },
};

/**
 * A slot as a colour string React Native can parse.
 *
 * The escape hatch for the handful of places a class name cannot reach —
 * `react-native-svg` stroke props, `placeholderTextColor` — which take a colour
 * *value*, not a style. Commas are not decoration: the triplets are stored
 * space-separated for Tailwind's `rgb(var(--x) / <alpha>)` syntax, and RN's
 * colour parser does not accept that spelling.
 *
 * Everything that *can* use a semantic class name must; this is not a general
 * way to read colours out of the palette.
 */
export const paletteColor = (colourway: Colourway, scheme: Scheme, slot: keyof PaletteSlots) =>
  `rgb(${PALETTES[colourway][scheme][slot].split(' ').join(', ')})`;

/** CSS variable name for a slot, e.g. `actionInk` → `--action-ink`. */
export const cssVarName = (slot: keyof PaletteSlots): string =>
  `--${slot.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;

/** A palette as the `{ '--ground': '31 111 92', ... }` map NativeWind's `vars()` wants. */
export function paletteVars(colourway: Colourway, scheme: Scheme): Record<string, string> {
  const palette = PALETTES[colourway][scheme];
  return Object.fromEntries(
    (Object.keys(palette) as (keyof PaletteSlots)[]).map((slot) => [
      cssVarName(slot),
      palette[slot],
    ]),
  );
}
