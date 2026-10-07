import appJson from '../../../app.json';
import {
  BUNDLED_FONTS,
  type Width,
  font,
  lookTokens,
  paint,
  sepLineStyle,
  sizeTokens,
} from '../looks';
import { LOOKS } from '../palettes';

const WIDTHS: Width[] = [100, 80, 65, 62];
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

  it('registers exactly the families and weights the looks draw with', () => {
    expect(registered()).toEqual(BUNDLED_FONTS);
  });

  it('answers every look, role, width and weight with a bundled cut', () => {
    for (const look of LOOKS) {
      for (const role of ['text', 'num'] as const) {
        for (const width of WIDTHS) {
          for (const weight of WEIGHTS) {
            const f = font(look, role, weight, width);
            const weights: readonly number[] = BUNDLED_FONTS[f.fontFamily];
            expect(weights).toContain(Number(f.fontWeight));
          }
        }
      }
    }
  });

  it('draws Floor at the width asked for and the other looks at 100%', () => {
    expect(font('floor', 'num', 800, 62).fontFamily).toBe('Archivo62');
    expect(font('floor', 'text', 800, 65).fontFamily).toBe('Archivo65');
    expect(font('floor', 'text', 700, 80).fontFamily).toBe('Archivo80');
    expect(font('floor', 'text', 400).fontFamily).toBe('Archivo');
    expect(font('day', 'num', 800, 62).fontFamily).toBe('RethinkSans');
    expect(font('ledger', 'text', 600, 80).fontFamily).toBe('IBMPlexSans');
  });

  it('draws Ledger numbers in the monospace, and its 800 at Plex Mono’s heaviest, 700', () => {
    expect(font('ledger', 'num', 800)).toEqual({ fontFamily: 'IBMPlexMono', fontWeight: '700' });
  });

  it('snaps a missing weight to the nearest, heavier on a tie', () => {
    // Archivo80 has 600-800: 500 is nearest 600. Archivo65 has 700/800: 600 is nearest 700.
    expect(font('floor', 'text', 500, 80).fontWeight).toBe('600');
    expect(font('floor', 'text', 600, 65).fontWeight).toBe('700');
    // Archivo62 is 800 only.
    expect(font('floor', 'num', 400, 62).fontWeight).toBe('800');
    // 650 is equally far from 600 and 700.
    expect(font('day', 'text', 650)).toEqual({ fontFamily: 'RethinkSans', fontWeight: '700' });
  });
});

describe('look tokens', () => {
  it('colours day titles with the day’s hue only in Day colour, and only for a day', () => {
    expect(lookTokens('day', 'light', 'pull').dayCol).toBe('action');
    expect(lookTokens('day', 'light', 'neutral').dayCol).toBe('ink');
    expect(lookTokens('floor', 'dark', 'push').dayCol).toBe('ink');
    expect(lookTokens('ledger', 'light', 'legs').dayCol).toBe('ink');
  });

  it('resolves the tokens that differ between light and dark', () => {
    // Floor's yellow is a signal on dark; on light it isn't legible as text, so ink.
    expect(lookTokens('floor', 'dark').sigText).toBe('action');
    expect(lookTokens('floor', 'light').sigText).toBe('ink');
    expect(lookTokens('day', 'light').panelShadow).toEqual({
      y: -6,
      blur: 24,
      paint: 'rgba(28,35,51,0.07)',
    });
    expect(lookTokens('day', 'dark').panelShadow).toEqual({ y: -1, blur: 0, paint: 'rule' });
  });

  it('paints slots from the palette and passes literal colours through', () => {
    expect(paint('ink', 'floor', 'dark')).toBe('rgb(242, 242, 238)');
    expect(paint('action', 'day', 'light', 'push')).toBe('rgb(167, 70, 57)');
    expect(paint('transparent', 'ledger', 'light')).toBe('transparent');
    expect(paint('rgba(0,0,0,0.6)', 'floor', 'dark')).toBe('rgba(0,0,0,0.6)');
  });

  it('draws row dividers solid in Floor, dashed in Ledger, and not at all in Day colour', () => {
    expect(sepLineStyle(lookTokens('floor', 'dark'), 'x')).toEqual({
      borderBottomWidth: 1,
      borderBottomColor: 'x',
      borderStyle: 'solid',
    });
    expect(sepLineStyle(lookTokens('ledger', 'dark'), 'x').borderStyle).toBe('dashed');
    expect(sepLineStyle(lookTokens('day', 'dark'), 'x')).toEqual({});
  });
});

describe('screen sizes (SPEC §7)', () => {
  it('keeps the design sizes on the 412 × 892 design phone', () => {
    expect(sizeTokens('floor', 412, 892)).toEqual({
      compact: false,
      stripGap: 4,
      tileW: 46,
      tileH: 62,
      bigFs: 80,
      wheelBtnH: 44,
      wheelMidH: 76,
      wheelNbFs: 21,
      logH: 80,
    });
  });

  it('shrinks the Logging controls under 760 dp tall', () => {
    const floor = sizeTokens('floor', 412, 759);
    expect(floor).toMatchObject({ compact: true, bigFs: 64, logH: 68, wheelBtnH: 36, wheelMidH: 60, wheelNbFs: 18 });
    expect(sizeTokens('day', 412, 640)).toMatchObject({ bigFs: 43, logH: 60 });
    expect(sizeTokens('ledger', 412, 640)).toMatchObject({ bigFs: 43, logH: 52 });
    expect(sizeTokens('floor', 412, 760).compact).toBe(false);
  });

  it('fits seven day tiles across a 360 dp phone', () => {
    // Content 328 dp is under 330, so the gap closes to 2 and a tile is (328 - 12) / 7.
    const s = sizeTokens('floor', 360, 640);
    expect(s.stripGap).toBe(2);
    expect(s.tileW).toBe(45);
    expect(7 * s.tileW + 6 * s.stripGap).toBeLessThanOrEqual(360 - 32);
  });

  it('keeps Day colour’s tiles round as they shrink', () => {
    const s = sizeTokens('day', 330, 640);
    expect(s.tileW).toBeLessThan(44);
    expect(s.tileH).toBe(s.tileW);
  });
});
