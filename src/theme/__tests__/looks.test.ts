import appJson from '../../../app.json';
import { BUNDLED_FONTS, font, lookTokens, paint, dividerStyle, sizeTokens } from '../looks';

const WEIGHTS = [400, 500, 600, 700, 800];

describe('fonts', () => {
  /** What `app.json` registers with Android, family → weights, with each file checked. */
  const registered = () => {
    const plugin = appJson.expo.plugins.find(
      (p): p is [string, { android: { fonts: { fontFamily: string; fontDefinitions: { path: string; weight: number }[] }[] } }] =>
        Array.isArray(p) && p[0] === 'expo-font',
    );
    return Object.fromEntries(
      plugin![1].android.fonts.map((f) => [
        f.fontFamily,
        f.fontDefinitions.map((d) => {
          // Jest resolves a missing file as a missing module, so this fails on a typo.
          // eslint-disable-next-line @typescript-eslint/no-require-imports
          expect(() => require(`../../../${d.path.replace(/^\.\//, '')}`)).not.toThrow();
          return d.weight;
        }),
      ]),
    );
  };

  it('registers exactly the families and weights the app draws with', () => {
    expect(registered()).toEqual(BUNDLED_FONTS);
  });

  it('answers every role and weight with a bundled cut', () => {
    for (const role of ['text', 'num'] as const) {
      for (const weight of WEIGHTS) {
        const f = font(role, weight);
        const weights: readonly number[] = BUNDLED_FONTS[f.fontFamily];
        expect(weights).toContain(Number(f.fontWeight));
      }
    }
  });

  it('sets words in Plex Sans and numbers in Plex Mono', () => {
    expect(font('text', 600).fontFamily).toBe('IBMPlexSans');
    expect(font('num', 600).fontFamily).toBe('IBMPlexMono');
  });

  it('draws an 800 at the heaviest cut, 700', () => {
    expect(font('num', 800)).toEqual({ fontFamily: 'IBMPlexMono', fontWeight: '700' });
    expect(font('text', 800)).toEqual({ fontFamily: 'IBMPlexSans', fontWeight: '700' });
  });

  it('snaps a missing weight to the nearest, heavier on a tie', () => {
    expect(font('text', 440).fontWeight).toBe('400');
    expect(font('text', 450).fontWeight).toBe('500');
    expect(font('text', 300).fontWeight).toBe('400');
  });
});

describe('tokens', () => {
  it('colours day titles with the day’s ink, and only for a day', () => {
    expect(lookTokens('light', 'pull').dayColor).toBe('action');
    expect(lookTokens('dark', 'push').dayColor).toBe('action');
    expect(lookTokens('light', 'neutral').dayColor).toBe('ink');
  });

  it('resolves the tokens that differ between light and dark', () => {
    expect(lookTokens('light').scrim).toBe('rgba(27,26,23,0.35)');
    expect(lookTokens('dark').scrim).toBe('rgba(0,0,0,0.6)');
    expect(lookTokens('dark').panelShadow).toEqual({ y: -1.5, blur: 0, paint: 'ink' });
  });

  it('paints slots from the palette, in the day’s ink, and passes literal colours through', () => {
    expect(paint('ink', 'dark')).toBe('rgb(236, 231, 220)');
    expect(paint('action', 'light')).toBe('rgb(27, 26, 23)');
    expect(paint('action', 'light', 'push')).toBe('rgb(166, 52, 36)');
    expect(paint('action', 'dark', 'legs')).toBe('rgb(126, 196, 146)');
    expect(paint('transparent', 'light')).toBe('transparent');
    expect(paint('rgba(0,0,0,0.6)', 'dark')).toBe('rgba(0,0,0,0.6)');
  });

  it('draws row dividers dashed', () => {
    expect(dividerStyle(lookTokens('dark'), 'x')).toEqual({
      borderBottomWidth: 1,
      borderBottomColor: 'x',
      borderStyle: 'dashed',
    });
  });
});

describe('screen sizes (SPEC §7)', () => {
  it('keeps the design sizes on the 412 × 892 design phone', () => {
    expect(sizeTokens(412, 892)).toEqual({
      compact: false,
      stripGap: 4,
      tileWidth: 46,
      tileHeight: 56,
      wheelValueSize: 54,
      wheelButtonHeight: 44,
      wheelMiddleHeight: 76,
      wheelNumberSize: 21,
      logButtonHeight: 64,
    });
  });

  it('shrinks the Logging controls under 760 dp tall', () => {
    expect(sizeTokens(412, 759)).toMatchObject({ compact: true, wheelValueSize: 43, logButtonHeight: 52, wheelButtonHeight: 36, wheelMiddleHeight: 60, wheelNumberSize: 18 });
    expect(sizeTokens(412, 760).compact).toBe(false);
  });

  it('fits seven day tiles across a 360 dp phone', () => {
    // Content 328 dp is under 330, so the gap closes to 2 and a tile is (328 - 12) / 7.
    const s = sizeTokens(360, 640);
    expect(s.stripGap).toBe(2);
    expect(s.tileWidth).toBe(45);
    expect(7 * s.tileWidth + 6 * s.stripGap).toBeLessThanOrEqual(360 - 32);
  });
});
