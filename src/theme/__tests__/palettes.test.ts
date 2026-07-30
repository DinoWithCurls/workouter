import tailwindConfig from '../../../tailwind.config.js';
import { COLOURWAYS, PALETTES, cssVarName, type PaletteSlots } from '../palettes';

const SCHEMES = ['light', 'dark'] as const;

const slotNames = () => Object.keys(PALETTES.court.light) as (keyof PaletteSlots)[];

const rgb = (triplet: string) => triplet.split(' ').map(Number);

/** Largest per-channel gap between two `R G B` triplets, 0-255. */
const channelDistance = (a: string, b: string) => {
  const [ar, ag, ab] = rgb(a);
  const [br, bg, bb] = rgb(b);
  return Math.max(Math.abs(ar - br), Math.abs(ag - bg), Math.abs(ab - bb));
};

describe('palette slots', () => {
  it('defines every slot in all four palettes', () => {
    const expected = slotNames();

    for (const colourway of COLOURWAYS) {
      for (const scheme of SCHEMES) {
        expect(Object.keys(PALETTES[colourway][scheme]).sort()).toEqual([...expected].sort());
      }
    }
  });

  it('stores every slot as a space-separated RGB triplet', () => {
    // The spelling is load-bearing: Tailwind needs `R G B` for its
    // `rgb(var(--x) / <alpha-value>)` syntax. A stray `rgb(...)` or comma here
    // fails at render, not at import.
    for (const colourway of COLOURWAYS) {
      for (const scheme of SCHEMES) {
        for (const slot of slotNames()) {
          expect(PALETTES[colourway][scheme][slot]).toMatch(/^\d{1,3} \d{1,3} \d{1,3}$/);
        }
      }
    }
  });

  /**
   * `tailwind.config.js` says "keep this list identical to `PaletteSlots`. A name
   * here with no slot behind it renders transparent, silently." Nothing enforced
   * that, and the silent half is what makes it worth a test — adding `track`
   * without the config entry would have produced an invisible bar rather than an
   * error.
   */
  it('exposes every slot as a Tailwind colour name', () => {
    // The config is plain JS, so its type here is the fully-optional Tailwind
    // `Config`. Reading through it rather than asserting a shape keeps the
    // failure at "colour is missing" instead of a type-cast lie.
    const colours = Object.keys(tailwindConfig.theme?.extend?.colors ?? {});

    for (const slot of slotNames()) {
      expect(colours).toContain(cssVarName(slot).replace(/^--/, ''));
    }
    expect(colours).toHaveLength(slotNames().length);
  });
});

/**
 * The day strip in the exercise sheet draws on `ground`, unlike everything else
 * quiet in the language, which draws on `surface`. This is the regression that
 * produced it: Court light had `mark === ground` exactly, so a finished exercise
 * was drawn in the background colour and disappeared.
 */
describe('slots drawn on ground stay visible against it', () => {
  const MIN_DISTANCE = 20;

  for (const colourway of COLOURWAYS) {
    for (const scheme of SCHEMES) {
      const palette = PALETTES[colourway][scheme];

      it.each(['track', 'ink', 'state'] as const)(
        `${colourway} ${scheme}: %s is distinguishable from ground`,
        (slot) => {
          expect(channelDistance(palette[slot], palette.ground)).toBeGreaterThanOrEqual(
            MIN_DISTANCE,
          );
        },
      );
    }
  }
});
