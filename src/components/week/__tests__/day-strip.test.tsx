import { StyleSheet } from 'react-native';

import type { Tile } from '@/store/week';
import { paint } from '@/theme/looks';
import { renderWithProviders, screen, within } from '@/test-utils';

import { DayStrip } from '../day-strip';

const tile = (dayNumber: number, tint: Tile['tint'], state: Tile['state']): Tile => ({
  dayNumber,
  label: `D${dayNumber}`,
  state,
  progress: 0.5,
  tint,
});

const flat = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as object) as Record<string, unknown>;
const tab = (n: number) => screen.getByRole('tab', { name: new RegExp(`^Day ${n},`) });
const numberOf = (n: number) => within(tab(n)).getByText(String(n));
/** The tile is the nearest ancestor of the day number that draws its own box. */
const tileOf = (n: number) => {
  let el = numberOf(n).parent;
  while (el && flat(el).width === undefined) el = el.parent;
  return flat(el!);
};

const render = (tiles: Tile[]) => renderWithProviders(<DayStrip tiles={tiles} selected={1} onSelect={() => {}} />);

describe('DayStrip inks', () => {
  it("fills a done tile with its day's ink and draws its number in the ink's text colour", async () => {
    await render([tile(1, 'push', 'done'), tile(2, 'pull', 'done'), tile(3, 'neutral', 'done')]);
    for (const [n, tint] of [[1, 'push'], [2, 'pull'], [3, 'neutral']] as const) {
      expect(tileOf(n).backgroundColor).toBe(paint('action', 'light', tint));
      expect(flat(numberOf(n)).color).toBe(paint('actionInk', 'light'));
    }
    expect(tileOf(1).backgroundColor).not.toBe(tileOf(2).backgroundColor);
    expect(tileOf(1).backgroundColor).toBe('rgb(166, 52, 36)');
    expect(tileOf(2).backgroundColor).toBe('rgb(36, 72, 150)');
  });

  it("draws a planning tile's number and dashed 1.5 border in its day's ink, with no fill", async () => {
    await render([tile(1, 'push', 'planning'), tile(2, 'pull', 'planning')]);
    for (const [n, tint] of [[1, 'push'], [2, 'pull']] as const) {
      const ink = paint('action', 'light', tint);
      expect(flat(numberOf(n)).color).toBe(ink);
      expect(tileOf(n)).toMatchObject({ borderWidth: 1.5, borderStyle: 'dashed', borderColor: ink, backgroundColor: 'transparent' });
    }
    expect(tileOf(1).borderColor).not.toBe(tileOf(2).borderColor);
  });

  it("draws a planned or started tile's number in plain ink, with the ring in the day's ink", async () => {
    await render([tile(1, 'push', 'planned'), tile(2, 'pull', 'started')]);
    for (const n of [1, 2]) expect(flat(numberOf(n)).color).toBe(paint('ink', 'light'));
    expect(tileOf(1).boxShadow).toBe(`inset 0 0 0 1.5px ${paint('action', 'light', 'push')}`);
    expect(tileOf(2).boxShadow).toBe(`inset 0 0 0 2px ${paint('action', 'light', 'pull')}`);
  });

  it("draws the number of a not-planned, stopped and rest tile in each one's own colour", async () => {
    await render([tile(1, 'push', 'none'), tile(2, 'push', 'failed'), tile(3, 'push', 'rest')]);
    expect(flat(numberOf(1)).color).toBe(paint('inkMuted', 'light'));
    expect(flat(numberOf(2)).color).toBe(paint('changed', 'light'));
    expect(flat(numberOf(3)).color).toBe(paint('inkFaint', 'light'));
  });
});
