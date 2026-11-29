import { StyleSheet } from 'react-native';

import type { Bead } from '@/store/logging';
import { TintScope } from '@/theme/look';
import { paint } from '@/theme/looks';
import { renderWithProviders, screen } from '@/test/render';

import { Beads } from '../beads';

const beads: Bead[] = [
  { kind: 'logged', label: 'Set 1', value: '40×12' },
  { kind: 'now', label: 'Set 2', value: 'now' },
  { kind: 'upcoming', label: 'Set 3', value: '40×12' },
];

const ringOf = (label: string) =>
  (StyleSheet.flatten(screen.getByLabelText(label).props.style as object) as Record<string, string>).boxShadow;

describe('Beads', () => {
  it("rings the current set in the day's ink, and the ink differs between days", async () => {
    const seen: string[] = [];
    for (const tint of ['push', 'pull'] as const) {
      const view = await renderWithProviders(
        <TintScope tint={tint}>
          <Beads beads={beads} onPick={() => {}} reduceMotion />
        </TintScope>,
      );
      const ring = ringOf('Set 2, now');
      expect(ring).toBe(`inset 0 0 0 2px ${paint('action', 'light', tint)}`);
      seen.push(ring);
      await view.unmount();
    }
    expect(seen[0]).toBe('inset 0 0 0 2px rgb(166, 52, 36)');
    expect(seen[1]).toBe('inset 0 0 0 2px rgb(36, 72, 150)');
  });

  it('rings an upcoming set in the rule colour and a logged set not at all', async () => {
    await renderWithProviders(<Beads beads={beads} onPick={() => {}} reduceMotion />);
    expect(ringOf('Set 3, 40×12')).toBe(`inset 0 0 0 1px ${paint('rule', 'light')}`);
    expect(ringOf('Set 1, 40×12')).toBeUndefined();
  });
});
