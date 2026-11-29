import { StyleSheet } from 'react-native';
import { getAnimatedStyle } from 'react-native-reanimated';

import { lookTokens, paint } from '@/theme/looks';
import { act, fireEvent, renderWithProviders, screen } from '@/test/render';

import { BigButton, Button } from '../button';
import { Choice } from '../choice';

// The scheme a test renders in: light.
const tokens = lookTokens('light');
const colour = (p: Parameters<typeof paint>[0]) => paint(p, 'light');
const styleOf = (name: string, role: 'button' | 'radio' = 'button') =>
  StyleSheet.flatten(screen.getByRole(role, { name }).props.style);

describe('Button', () => {
  it('fades to 0.4 while disabled, and a press does nothing', async () => {
    const onPress = jest.fn();
    await renderWithProviders(<Button variant="primary" label="Save" onPress={onPress} disabled />);
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(styleOf('Save').opacity).toBe(0.4);
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(onPress).not.toHaveBeenCalled();
  });

  it("sets a primary button's label in the action's text colour, any other in ink, and an explicit tone over both", async () => {
    await renderWithProviders(
      <>
        <Button variant="primary" label="Primary" onPress={() => {}} />
        <Button variant="outline" label="Outline" onPress={() => {}} />
        <Button label="Quiet" onPress={() => {}} />
        <Button variant="primary" tone="changed" label="Primary toned" onPress={() => {}} />
        <Button variant="outline" tone="inkMuted" label="Outline toned" onPress={() => {}} />
      </>,
    );
    const labelColour = (text: string) => StyleSheet.flatten(screen.getByText(text).props.style).color;
    expect(labelColour('Primary')).toBe(colour('actionInk'));
    expect(labelColour('Outline')).toBe(colour('ink'));
    expect(labelColour('Quiet')).toBe(colour('ink'));
    expect(labelColour('Primary toned')).toBe(colour('changed'));
    expect(labelColour('Outline toned')).toBe(colour('inkMuted'));
    expect(colour('actionInk')).not.toBe(colour('ink'));
    expect(colour('changed')).not.toBe(colour('inkMuted'));
  });

  it('is not faded while it can be pressed', async () => {
    const onPress = jest.fn();
    await renderWithProviders(<Button variant="primary" label="Save" onPress={onPress} />);
    expect(styleOf('Save').opacity).toBeUndefined();
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('draws a text button 48 tall, and a field button 52 at the button corner', async () => {
    await renderWithProviders(
      <>
        <Button label="Retry" onPress={() => {}} />
        <Button variant="field" label="Spot it" onPress={() => {}} />
      </>,
    );
    expect(styleOf('Retry')).toMatchObject({ height: 48, paddingHorizontal: 4 });
    expect(styleOf('Spot it')).toMatchObject({ height: 52, borderRadius: tokens.buttonRadius });
  });

  it("draws a card's main action 56 tall and a small one inside it 44", async () => {
    await renderWithProviders(
      <>
        <Button variant="primary" kind="main" label="Plan this day" onPress={() => {}} />
        <Button variant="outline" kind="inCard" label="Edit" onPress={() => {}} />
      </>,
    );
    expect(styleOf('Plan this day').height).toBe(56);
    expect(styleOf('Edit')).toMatchObject({ height: 44, paddingHorizontal: 14 });
    const label = (text: string) => StyleSheet.flatten(screen.getByText(text).props.style);
    expect(label('Plan this day')).toMatchObject({ fontWeight: '700', fontSize: 18 });
    expect(label('Edit')).toMatchObject({ fontWeight: '600', fontSize: 15 });
  });

  it("draws a footer's way back 56 tall at 600 · 16, beside the way on at 700 · 18", async () => {
    await renderWithProviders(
      <>
        <Button variant="outline" kind="back" label="Cancel" onPress={() => {}} />
        <Button variant="primary" kind="main" label="Save" onPress={() => {}} />
      </>,
    );
    expect(styleOf('Cancel')).toMatchObject({ height: 56, paddingHorizontal: 18 });
    expect(styleOf('Save').height).toBe(56);
    const label = (text: string) => StyleSheet.flatten(screen.getByText(text).props.style);
    expect(label('Cancel')).toMatchObject({ fontWeight: '600', fontSize: 16 });
    expect(label('Save')).toMatchObject({ fontWeight: '700', fontSize: 18 });
  });

  it('leaves the height to its content when it is neither a text nor a field button', async () => {
    await renderWithProviders(
      <>
        <Button variant="primary" label="Got it" onPress={() => {}} />
        <Button onPress={() => {}} accessibilityLabel="Back to Week">
          <></>
        </Button>
      </>,
    );
    expect(styleOf('Got it').height).toBeUndefined();
    expect(styleOf('Back to Week')).toMatchObject({ height: undefined, paddingHorizontal: undefined });
  });
});

describe('BigButton', () => {
  it("is as tall as Log set's, says what it saves, and presses", async () => {
    const onPress = jest.fn();
    await renderWithProviders(<BigButton label="Log set 1" value="40 × 12" onPress={onPress} accessibilityLabel="Log set 1, 40 × 12" />);
    expect(styleOf('Log set 1, 40 × 12')).toMatchObject({ height: tokens.logButtonHeight, backgroundColor: colour('action') });
    expect(screen.getByText('40 × 12')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Log set 1, 40 × 12' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('presses in to 0.98 and back out', async () => {
    jest.useFakeTimers();
    try {
      await renderWithProviders(<BigButton label="Complete Day 2" onPress={() => {}} />);
      const button = screen.getByRole('button', { name: 'Complete Day 2' });
      // The press moves the view around the button, which Reanimated draws outside React.
      const scale = () => getAnimatedStyle(button.parent as never).transform?.[0];
      await fireEvent(button, 'pressIn');
      await act(async () => jest.advanceTimersByTimeAsync(200));
      expect(scale()).toEqual({ scale: 0.98 });
      await fireEvent(button, 'pressOut');
      await act(async () => jest.advanceTimersByTimeAsync(200));
      expect(scale()).toEqual({ scale: 1 });
    } finally {
      jest.useRealTimers();
    }
  });

  it('fades like every other control while it cannot be pressed', async () => {
    const onPress = jest.fn();
    await renderWithProviders(<BigButton label="Log set 1" onPress={onPress} disabled />);
    expect(styleOf('Log set 1').opacity).toBe(0.4);
    await fireEvent.press(screen.getByRole('button', { name: 'Log set 1' }));
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('Choice', () => {
  it('fills the pick with ink and leaves the rest on the off fill', async () => {
    await renderWithProviders(
      <>
        <Choice label="Barbell" selected onPress={() => {}} />
        <Choice label="Dumbbell" selected={false} onPress={() => {}} />
      </>,
    );
    expect(screen.getByRole('radio', { name: 'Barbell' }).props.accessibilityState).toEqual({ checked: true });
    expect(styleOf('Barbell', 'radio').backgroundColor).toBe(colour(tokens.selectedBg));
    expect(styleOf('Dumbbell', 'radio').backgroundColor).toBe(colour(tokens.unselectedBg));
  });

  it('rings the rest on nothing, and leaves the pick unringed', async () => {
    await renderWithProviders(
      <>
        <Choice label="Plate-loaded" selected={false} onPress={() => {}} />
        <Choice label="Selectorised" selected onPress={() => {}} />
      </>,
    );
    expect(styleOf('Plate-loaded', 'radio')).toMatchObject({
      backgroundColor: 'transparent',
      boxShadow: `inset 0 0 0 1px ${colour('rule')}`,
    });
    expect(styleOf('Selectorised', 'radio').boxShadow).toBeUndefined();
  });
});
