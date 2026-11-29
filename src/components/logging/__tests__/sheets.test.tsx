import { StyleSheet } from 'react-native';

import { getPattern } from '@/data';
import { lookTokens, paint } from '@/theme/looks';
import { renderWithProviders, screen } from '@/test/render';

import { HowToSheet } from '../sheets';

const pattern = getPattern('lateral_raise')!;

describe('HowToSheet: Watch on YouTube', () => {
  it('is a ringed field 52 tall, with no fill of its own', async () => {
    await renderWithProviders(<HowToSheet visible onClose={() => {}} pattern={pattern} romCues={[]} />);
    const style = StyleSheet.flatten(screen.getByRole('link', { name: 'Watch on YouTube ↗' }).props.style);
    expect(style.backgroundColor).toBe(paint('transparent', 'light'));
    expect(style.boxShadow).toContain(paint('rule', 'light'));
    expect(style).toMatchObject({ height: 52, borderRadius: lookTokens('light').buttonRadius });
  });
});
