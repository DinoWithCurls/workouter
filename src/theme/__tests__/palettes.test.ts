import tailwindConfig from '../../../tailwind.config.js';
import { type DayTint, LOOKS, type PaletteSlots, cssVarName, palette, paletteVars } from '../palettes';

const SCHEMES = ['light', 'dark'] as const;
const TINTS: DayTint[] = ['neutral', 'push', 'pull', 'legs'];

/** Every palette the app can draw: Day colour has one per tint, the others one. */
const ALL = LOOKS.flatMap((look) =>
  SCHEMES.flatMap((scheme) =>
    (look === 'day' ? TINTS : (['neutral'] as DayTint[])).map((tint) => ({
      name: `${look} ${scheme}${look === 'day' ? ` ${tint}` : ''}`,
      p: palette(look, scheme, tint),
    })),
  ),
);

const slotNames = () => Object.keys(palette('floor', 'dark')) as (keyof PaletteSlots)[];

/** WCAG relative luminance of an `R G B` triplet. */
const luminance = (triplet: string) => {
  const [r, g, b] = triplet.split(' ').map((v) => {
    const s = Number(v) / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe('palette slots', () => {
  it.each(ALL)('$name defines every slot as a space-separated RGB triplet', ({ p }) => {
    // The spelling is load-bearing: Tailwind needs `R G B` for its
    // `rgb(var(--x) / <alpha-value>)` syntax. A stray `rgb(...)` or comma here
    // fails at render, not at import.
    expect(Object.keys(p).sort()).toEqual([...slotNames()].sort());
    for (const slot of slotNames()) expect(p[slot]).toMatch(/^\d{1,3} \d{1,3} \d{1,3}$/);
  });

  /**
   * `tailwind.config.js` must list exactly the `PaletteSlots`. A name there with no
   * slot behind it renders transparent, silently.
   */
  it('exposes every slot as a Tailwind colour name', () => {
    const colours = Object.keys(tailwindConfig.theme?.extend?.colors ?? {});
    expect(colours.sort()).toEqual(slotNames().map((s) => cssVarName(s).replace(/^--/, '')).sort());
  });
});

describe('tint', () => {
  it('re-colours Day colour by the day on screen', () => {
    const actions = TINTS.map((t) => palette('day', 'light', t).action);
    // pull shares neutral's hue; push and legs each have their own.
    expect(new Set(actions).size).toBe(3);
    expect(paletteVars('day', 'dark', 'legs')['--action']).toBe(palette('day', 'dark', 'legs').action);
  });

  it.each(['floor', 'ledger'] as const)('leaves %s alone', (look) => {
    for (const scheme of SCHEMES) {
      for (const tint of TINTS) expect(palette(look, scheme, tint)).toBe(palette(look, scheme));
    }
  });
});

/**
 * Design doc §11: body text at least 4.5:1 against its background in every look and
 * scheme. `inkFaint` is exempt: it is only for disabled or decorative text.
 */
describe('text contrast', () => {
  const pairs: [keyof PaletteSlots, keyof PaletteSlots][] = [
    ['ink', 'ground'],
    ['ink', 'surface'],
    ['inkMuted', 'ground'],
    ['inkMuted', 'surface'],
    ['inkMuted', 'surfaceStrong'],
    ['note', 'ground'],
    ['changed', 'ground'],
    ['changed', 'surface'],
    ['actionInk', 'action'],
  ];
  it.each(ALL)('$name', ({ p }) => {
    for (const [fg, bg] of pairs) {
      expect({ fg, bg, ratio: contrast(p[fg], p[bg]) >= 4.5 }).toEqual({ fg, bg, ratio: true });
    }
  });
});
