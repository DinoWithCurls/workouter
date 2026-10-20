import { StyleSheet } from 'react-native';

import { paint } from '@/theme/looks';
import { fireEvent, renderWithProviders, screen } from '@/test-utils';

import { Dialog, DialogOption } from '../dialog';

// The default look and scheme a test renders in: Floor, light.
const colour = (p: Parameters<typeof paint>[0]) => paint(p, 'floor', 'light');
const styleOf = (name: string) => StyleSheet.flatten(screen.getByRole('button', { name }).props.style);

describe('Dialog', () => {
  const setup = () => {
    const onKeep = jest.fn();
    const onGo = jest.fn();
    return renderWithProviders(
      <Dialog
        visible
        title="Plan Day 2 again?"
        supportingText="The coach replaces this plan."
        actions={[
          { label: 'Keep it', onPress: onKeep },
          { label: 'Plan again', onPress: onGo, tone: 'action' },
        ]}
        onDismiss={() => {}}
      />,
    ).then(() => ({ onKeep, onGo }));
  };

  it('shows its actions as written, each a button', async () => {
    await setup();
    expect(screen.getByRole('button', { name: 'Keep it' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Plan again' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Plan Day 2 again?' })).toBeOnTheScreen();
  });

  it('fills the action the dialog is for and rings the other', async () => {
    await setup();
    expect(styleOf('Plan again').backgroundColor).toBe(colour('action'));
    expect(styleOf('Keep it').backgroundColor).toBeUndefined();
  });

  it('calls the handler of the action pressed, and only that one', async () => {
    const { onKeep, onGo } = await setup();
    await fireEvent.press(screen.getByRole('button', { name: 'Keep it' }));
    expect(onKeep).toHaveBeenCalledTimes(1);
    expect(onGo).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Plan again' }));
    expect(onGo).toHaveBeenCalledTimes(1);
  });
});

describe('DialogOption', () => {
  it('is a button with its label and description, and presses', async () => {
    const onPress = jest.fn();
    await renderWithProviders(
      <Dialog visible title="Export" actions={[]} onDismiss={() => {}}>
        <DialogOption label="Copy JSON" description="Straight to the clipboard" onPress={onPress} />
      </Dialog>,
    );
    expect(screen.getByText('Straight to the clipboard')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: /^Copy JSON/ }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
