import AsyncStorage from '@react-native-async-storage/async-storage';
import { StyleSheet } from 'react-native';

import { getPattern } from '@/data';
import { lookTokens, paint } from '@/theme/looks';
import type { Look } from '@/theme/palettes';
import { renderWithProviders, screen } from '@/test-utils';

import { HowToSheet } from '../sheets';

const pattern = getPattern('lateral_raise')!;

const renderIn = async (look: Look) => {
  await AsyncStorage.setItem('workouter.look', look);
  await renderWithProviders(<HowToSheet visible onClose={() => {}} pattern={pattern} romCues={[]} />);
  return StyleSheet.flatten(screen.getByRole('link', { name: 'Watch on YouTube ↗' }).props.style);
};

afterEach(() => AsyncStorage.clear());

describe('HowToSheet: Watch on YouTube', () => {
  it.each(['floor', 'day'] as const)('stands on the strong surface in %s, whose sheet is the field colour', async (look) => {
    const style = await renderIn(look);
    const tokens = lookTokens(look, 'light');
    expect(style.backgroundColor).toBe(paint('surfaceStrong', look, 'light'));
    expect(style.backgroundColor).not.toBe(paint(tokens.sheetBg, look, 'light'));
    expect(style).toMatchObject({ height: 52, borderRadius: tokens.rBtn });
  });

  it('keeps its ringed field in ledger, where the sheet is not the field colour', async () => {
    const style = await renderIn('ledger');
    expect(style.backgroundColor).toBe(paint('transparent', 'ledger', 'light'));
    expect(style.boxShadow).toContain(paint('rule', 'ledger', 'light'));
    expect(style.height).toBe(52);
  });
});
