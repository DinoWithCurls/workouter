import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Keyboard, StyleSheet, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LookProvider } from '@/theme/look';

import { Sheet } from '../sheet';

const metrics = { frame: { x: 0, y: 0, width: 412, height: 892 }, insets: { top: 24, left: 0, right: 0, bottom: 24 } };

const setup = (onClose = jest.fn(), visible = true) =>
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <LookProvider>
        <Sheet visible={visible} title="Edit" onClose={onClose}>
          <Text>Inside</Text>
        </Sheet>
      </LookProvider>
    </SafeAreaProvider>,
  );

const modalOf = () => screen.container.queryAll((n) => (n.type as unknown) === 'Modal')[0];

afterEach(() => jest.restoreAllMocks());

describe('Sheet', () => {
  it('is a window of its own over the screen, so the tab bar cannot ride up over it', async () => {
    await setup();
    expect(modalOf().props).toMatchObject({ transparent: true, statusBarTranslucent: true, navigationBarTranslucent: true });
  });

  it('lifts the panel by the height of the keyboard that opens over it', async () => {
    // The keyboard is faked: what it tells its listeners is what the phone would.
    const listeners: Record<string, (e: unknown) => void> = {};
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((name: string, fn: (e: unknown) => void) => {
      listeners[name] = fn;
      return { remove: () => {} };
    }) as unknown as typeof Keyboard.addListener);
    await setup();
    // The view that avoids the keyboard is the one that measures itself and pads.
    const avoiding = () => screen.container.queryAll((n) => typeof n.props.onLayout === 'function')[0];
    const padding = () => StyleSheet.flatten(avoiding().props.style).paddingBottom;
    const layout = { x: 0, y: 0, width: 412, height: 892 };
    await act(async () => avoiding().props.onLayout({ persist: () => {}, nativeEvent: { layout } }));
    expect(padding()).toBe(0);

    await act(async () => {
      listeners.keyboardWillShow({ duration: 0, endCoordinates: { screenX: 0, screenY: 600, width: 412, height: 292 } });
    });
    expect(padding()).toBe(292);
    await act(async () => {
      listeners.keyboardWillHide({ duration: 0, endCoordinates: { screenX: 0, screenY: 892, width: 412, height: 0 } });
    });
    expect(padding()).toBe(0);
  });

  it('closes from Close and from the system Back', async () => {
    const onClose = jest.fn();
    await setup(onClose);
    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    modalOf().props.onRequestClose();
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('draws nothing when not visible', async () => {
    await setup(jest.fn(), false);
    expect(screen.queryByText('Inside')).toBeNull();
  });
});
