import { DEFAULT_LINE_BOX, maxFontScaleIn } from '../ui/type-scale';

/**
 * The caps are an accessibility cost, so the rules worth testing are: a box that
 * already survives 2x must not be capped at all, and a box that is capped must still
 * clear the font sizes people actually use.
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
