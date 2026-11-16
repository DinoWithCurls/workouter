import AsyncStorage from '@react-native-async-storage/async-storage';
import { Appearance, Pressable, Text } from 'react-native';

import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { LookProvider, TintScope, useLook } from '../look';

const mockPhoneScheme = jest.fn<'light' | 'dark', []>(() => 'light');
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: () => mockPhoneScheme(),
}));

/** Shows what the provider resolved, and offers its setters as buttons. */
function Probe() {
  const { scheme, schemePreference, tint, color, ready, setSchemePreference } = useLook();
  return (
    <>
      <Text testID="state">{ready ? `${schemePreference} ${scheme} ${tint}` : 'loading'}</Text>
      <Text testID="action">{color('action')}</Text>
      <Pressable onPress={() => setSchemePreference('light')}><Text>light</Text></Pressable>
      <Pressable onPress={() => setSchemePreference('dark')}><Text>dark</Text></Pressable>
      <Pressable onPress={() => setSchemePreference('system')}><Text>system</Text></Pressable>
    </>
  );
}

const mount = async () => {
  const result = await render(
    <LookProvider>
      <Probe />
    </LookProvider>,
  );
  await waitFor(() => expect(screen.getByTestId('state')).not.toHaveTextContent('loading'));
  return result;
};
const state = () => screen.getByTestId('state').props.children;

beforeEach(async () => {
  await AsyncStorage.clear();
  mockPhoneScheme.mockReturnValue('light');
  jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});
});

it('starts following the phone', async () => {
  mockPhoneScheme.mockReturnValue('dark');
  await mount();
  expect(state()).toBe('system dark neutral');
  expect(Appearance.setColorScheme).toHaveBeenLastCalledWith('unspecified');
});

it('keeps light/dark across a restart', async () => {
  const first = await mount();
  await fireEvent.press(screen.getByText('dark'));
  expect(state()).toBe('dark dark neutral');
  await first.unmount();

  await mount();
  expect(state()).toBe('dark dark neutral');
});

it('draws a forced scheme over the phone’s, and hands control back on Follow phone', async () => {
  await mount();
  await fireEvent.press(screen.getByText('dark'));
  expect(state()).toBe('dark dark neutral');
  // The phone is told too, so the tab bar and system bars switch with the app.
  expect(Appearance.setColorScheme).toHaveBeenLastCalledWith('dark');

  await fireEvent.press(screen.getByText('system'));
  expect(state()).toBe('system light neutral');
  expect(Appearance.setColorScheme).toHaveBeenLastCalledWith('unspecified');
});

it('ignores a stored value it does not know, and the look it once stored', async () => {
  await AsyncStorage.setItem('workouter.look', 'day');
  await AsyncStorage.setItem('workouter.scheme', 'sepia');
  await mount();
  expect(state()).toBe('system light neutral');
  expect(await AsyncStorage.getItem('workouter.look')).toBe('day');
});

/** Shows the action colour inside a day's scope. */
function Tinted() {
  const { color, tint } = useLook();
  return <Text testID="tinted">{`${tint} ${color('action')}`}</Text>;
}

it('inks a day’s scope in its colour, in light and dark, and nothing outside it', async () => {
  await render(
    <LookProvider>
      <Probe />
      <TintScope tint="legs">
        <Tinted />
      </TintScope>
    </LookProvider>,
  );
  await waitFor(() => expect(screen.getByTestId('state')).not.toHaveTextContent('loading'));
  expect(screen.getByTestId('tinted').props.children).toBe('legs rgb(30, 106, 62)');
  // Outside the scope the app stays neutral: ink.
  expect(state()).toBe('system light neutral');
  expect(screen.getByTestId('action').props.children).toBe('rgb(27, 26, 23)');

  await fireEvent.press(screen.getByText('dark'));
  expect(screen.getByTestId('tinted').props.children).toBe('legs rgb(126, 196, 146)');
  expect(screen.getByTestId('action').props.children).toBe('rgb(236, 231, 220)');
});
