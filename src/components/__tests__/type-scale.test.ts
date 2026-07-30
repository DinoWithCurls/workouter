import {
  DEFAULT_LINE_BOX,
  KEY_GLYPH_SCALE,
  ROUND_ICON_SCALE,
  RUNG_LABEL_SCALE,
  maxFontScaleIn,
} from '../ui/type-scale';

/**
 * The caps are an accessibility cost, so what is worth testing is not the
 * arithmetic for its own sake — it is the two rules that keep the cost honest:
 * a box that already survives 2× must not be capped at all, and a box that does
 * get capped must still clear the font size people actually use.
 */
describe('maxFontScaleIn', () => {
  it('does not cap a box that already survives the largest system setting', () => {
    // The sheet's ✕: 36dp, 2.5px border, text-sm with leading-none.
    expect(maxFontScaleIn(36 - 2.5 * 2, 14, 1)).toBeUndefined();
    expect(maxFontScaleIn(100, 10, 1)).toBeUndefined();
  });

  it('caps exactly at the boundary rather than just below it', () => {
    expect(maxFontScaleIn(20, 10, 1)).toBeUndefined(); // 2.0 — no cap
    expect(maxFontScaleIn(19, 10, 1)).toBe(1.9);
  });

  it('rounds down, so the line box never reaches the edge it was measured to', () => {
    // 1.4545… would clip at the third decimal place if it rounded up.
    expect(maxFontScaleIn(20, 11)).toBe(1.45);
  });

  it('assumes a line box larger than the font, unless told otherwise', () => {
    expect(DEFAULT_LINE_BOX).toBeGreaterThan(1);
    // `leading-none` is the only thing that makes the line box equal the font
    // size; without it the same box holds a smaller multiplier.
    expect(maxFontScaleIn(30, 20, 1)).toBe(1.5);
    expect(maxFontScaleIn(30, 20)).toBeLessThan(maxFontScaleIn(30, 20, 1)!);
  });
});

describe('the capped controls', () => {
  const CAPPED = {
    KEY_GLYPH_SCALE,
    RUNG_LABEL_SCALE,
    ROUND_ICON_SCALE,
  };

  it.each(Object.entries(CAPPED))('%s is actually capped', (_name, cap) => {
    // If one of these ever derives to `undefined`, the box grew and the
    // `maxFontSizeMultiplier` on it is dead weight that should come off.
    expect(cap).toBeDefined();
  });

  /**
   * Android's font size slider has four steps above default; 1.3 is where most
   * people who change it at all end up. A control that cannot reach that is not
   * a cap any more, it is a control painted too small — which is a geometry bug
   * to fix in the box, not a number to lower here.
   */
  it.each(Object.entries(CAPPED))('%s still clears the everyday large setting', (_name, cap) => {
    expect(cap).toBeGreaterThanOrEqual(1.3);
  });

  it.each(Object.entries(CAPPED))('%s never shrinks text below its design size', (_name, cap) => {
    expect(cap).toBeGreaterThanOrEqual(1);
  });
});
