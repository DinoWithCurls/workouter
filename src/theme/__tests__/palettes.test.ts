import tailwindConfig from '../../../tailwind.config.js';
import { type DayTint, type PaletteSlots, cssVarName, palette, paletteVars } from '../palettes';

const SCHEMES = ['light', 'dark'] as const;
const TINTS: DayTint[] = ['neutral', 'push', 'pull', 'legs'];

/** Every palette the app can draw: one per scheme and day type. */
const ALL = SCHEMES.flatMap((scheme) =>
  TINTS.map((tint) => ({ name: `${scheme} ${tint}`, scheme, tint, p: palette(scheme, tint) })),
);

const slotNames = () => Object.keys(palette('dark')) as (keyof PaletteSlots)[];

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
  const INK = {
    light: { neutral: '27 26 23', push: '166 52 36', pull: '36 72 150', legs: '30 106 62' },
    dark: { neutral: '236 231 220', push: '236 140 116', pull: '140 172 236', legs: '126 196 146' },
  } as const;

  it.each(ALL)('$name draws action in the day’s ink, and neutral in plain ink', ({ scheme, tint, p }) => {
    expect(p.action).toBe(INK[scheme][tint]);
    expect(palette(scheme, 'neutral').action).toBe(palette(scheme).ink);
  });

  it('gives each day type its own ink in each scheme', () => {
    for (const scheme of SCHEMES) {
      expect(new Set(TINTS.map((t) => palette(scheme, t).action)).size).toBe(4);
    }
  });

  it('colours the equipment strokes with the ink of push, pull and legs', () => {
    for (const scheme of SCHEMES) {
      for (const tint of ['push', 'pull', 'legs'] as const) {
        expect(palette(scheme, tint).diagramGear).toBe(palette(scheme, tint).action);
      }
    }
  });

  it('changes nothing but the ink between day types', () => {
    const base: (keyof PaletteSlots)[] = ['ground', 'surface', 'surfaceStrong', 'ink', 'inkMuted', 'inkFaint', 'rule', 'changed', 'note'];
    for (const scheme of SCHEMES) {
      for (const tint of TINTS) {
        for (const slot of base) expect(palette(scheme, tint)[slot]).toBe(palette(scheme)[slot]);
      }
    }
  });

  it('hands the day’s ink to the CSS variables', () => {
    expect(paletteVars('dark', 'legs')['--action']).toBe('126 196 146');
    expect(paletteVars('light', 'push')['--action-ink']).toBe('244 241 233');
  });
});

/**
 * Body text is at least 4.5:1 (WCAG AA) against its background in every scheme
 * and day type. `inkFaint` is exempt: it is only for disabled or decorative text.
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
