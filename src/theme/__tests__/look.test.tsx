import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';
import { Appearance, Pressable, Text } from 'react-native';

import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { LookProvider, Relaid, TintScope, useLook } from '../look';

const mockPhoneScheme = jest.fn<'light' | 'dark', []>(() => 'light');
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: () => mockPhoneScheme(),
}));

/** Shows what the provider resolved, and offers its setters as buttons. */
function Probe() {
  const { look, scheme, schemePreference, tint, color, ready, setLook, setSchemePreference } =
    useLook();
  return (
    <>
      <Text testID="state">{ready ? `${look} ${schemePreference} ${scheme} ${tint}` : 'loading'}</Text>
      <Text testID="action">{color('action')}</Text>
      <Pressable onPress={() => setLook('ledger')}><Text>ledger</Text></Pressable>
      <Pressable onPress={() => setLook('day')}><Text>day</Text></Pressable>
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

/** Shows the action colour inside a day's scope. */
function Tinted() {
  const { color, tint } = useLook();
  return <Text testID="tinted">{`${tint} ${color('action')}`}</Text>;
}

it('re-colours Day colour inside a day’s scope, and nothing outside it', async () => {
  await render(
    <LookProvider>
      <Probe />
      <TintScope tint="legs">
        <Tinted />
      </TintScope>
    </LookProvider>,
  );
  await waitFor(() => expect(screen.getByTestId('state')).not.toHaveTextContent('loading'));
  const floorAction = screen.getByTestId('action').props.children;
  // Floor has one palette: the scope changes nothing.
  expect(screen.getByTestId('tinted').props.children).toBe(`legs ${floorAction}`);

  await fireEvent.press(screen.getByText('day'));
  expect(screen.getByTestId('tinted').props.children).toBe('legs rgb(29, 125, 62)');
  // Outside the scope the app stays neutral.
  expect(screen.getByTestId('state').props.children).toBe('day system light neutral');
  expect(screen.getByTestId('action').props.children).not.toBe('rgb(29, 125, 62)');
});

// Android keeps a text's line breaks from its first font, so a look change must lay
// every text out again; light and dark only recolour, and keep what is mounted.
it('Relaid mounts its children afresh when the look changes, not when light or dark does', async () => {
  let mounts = 0;
  function Counted() {
    useEffect(() => {
      mounts += 1;
    }, []);
    return null;
  }
  await render(
    <LookProvider>
      <Probe />
      <Relaid>
        <Counted />
      </Relaid>
    </LookProvider>,
  );
  await waitFor(() => expect(screen.getByTestId('state')).not.toHaveTextContent('loading'));
  const before = mounts;
  await fireEvent.press(screen.getByText('dark'));
  expect(mounts).toBe(before);
  await fireEvent.press(screen.getByText('ledger'));
  expect(mounts).toBe(before + 1);
  await fireEvent.press(screen.getByText('day'));
  expect(mounts).toBe(before + 2);
});
