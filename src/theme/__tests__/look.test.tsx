import AsyncStorage from '@react-native-async-storage/async-storage';
import { Appearance, Pressable, Text } from 'react-native';

import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { LookProvider, useLook } from '../look';

const mockPhoneScheme = jest.fn<'light' | 'dark', []>(() => 'light');
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: () => mockPhoneScheme(),
}));

/** Shows what the provider resolved, and offers its setters as buttons. */
function Probe() {
  const { look, scheme, schemePreference, tint, color, ready, setLook, setSchemePreference, setTint } =
    useLook();
  return (
    <>
      <Text testID="state">{ready ? `${look} ${schemePreference} ${scheme} ${tint}` : 'loading'}</Text>
      <Text testID="action">{color('action')}</Text>
      <Pressable onPress={() => setLook('ledger')}><Text>ledger</Text></Pressable>
      <Pressable onPress={() => setLook('day')}><Text>day</Text></Pressable>
      <Pressable onPress={() => setSchemePreference('dark')}><Text>dark</Text></Pressable>
      <Pressable onPress={() => setSchemePreference('system')}><Text>system</Text></Pressable>
      <Pressable onPress={() => setTint('legs')}><Text>legs</Text></Pressable>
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

it('starts in Floor, following the phone', async () => {
  mockPhoneScheme.mockReturnValue('dark');
  await mount();
  expect(state()).toBe('floor system dark neutral');
  expect(Appearance.setColorScheme).toHaveBeenLastCalledWith('unspecified');
});

it('keeps the look and light/dark across a restart', async () => {
  const first = await mount();
  await fireEvent.press(screen.getByText('ledger'));
  await fireEvent.press(screen.getByText('dark'));
  expect(state()).toBe('ledger dark dark neutral');
  await first.unmount();

  await mount();
  expect(state()).toBe('ledger dark dark neutral');
});

it('draws a forced scheme over the phone’s, and hands control back on Follow phone', async () => {
  await mount();
  await fireEvent.press(screen.getByText('dark'));
  expect(state()).toBe('floor dark dark neutral');
  // The phone is told too, so the tab bar and system bars switch with the app.
  expect(Appearance.setColorScheme).toHaveBeenLastCalledWith('dark');

  await fireEvent.press(screen.getByText('system'));
  expect(state()).toBe('floor system light neutral');
  expect(Appearance.setColorScheme).toHaveBeenLastCalledWith('unspecified');
});

it('ignores a stored value it does not know', async () => {
  await AsyncStorage.setItem('workouter.look', 'court');
  await AsyncStorage.setItem('workouter.scheme', 'sepia');
  await mount();
  expect(state()).toBe('floor system light neutral');
});

it('re-colours Day colour by the tint, and nothing else', async () => {
  await mount();
  const floorAction = screen.getByTestId('action').props.children;
  await fireEvent.press(screen.getByText('legs'));
  expect(screen.getByTestId('action').props.children).toBe(floorAction);

  await fireEvent.press(screen.getByText('day'));
  expect(screen.getByTestId('action').props.children).toBe('rgb(29, 125, 62)');
});
