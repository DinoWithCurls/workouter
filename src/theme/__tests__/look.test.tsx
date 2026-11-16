import AsyncStorage from '@react-native-async-storage/async-storage';
import { Appearance, Text } from 'react-native';

import { render, screen } from '@testing-library/react-native';
import { setPhoneScheme } from '@/test-phone';
import { LookProvider, TintScope, useLook } from '../look';

/** Shows what the provider resolved. */
function Probe() {
  const { scheme, tint, color } = useLook();
  return (
    <>
      <Text testID="state">{`${scheme} ${tint}`}</Text>
      <Text testID="action">{color('action')}</Text>
    </>
  );
}

const state = () => screen.getByTestId('state').props.children;
const action = () => screen.getByTestId('action').props.children;

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});
});

it('draws the phone’s light or dark, and switches when the phone does', async () => {
  await setPhoneScheme('dark');
  await render(
    <LookProvider>
      <Probe />
    </LookProvider>,
  );
  expect(state()).toBe('dark neutral');
  expect(action()).toBe('rgb(236, 231, 220)');

  await setPhoneScheme('light');
  expect(state()).toBe('light neutral');
  expect(action()).toBe('rgb(27, 26, 23)');
});

it('ignores a light or dark and a look stored by an older build, and leaves the phone’s setting alone', async () => {
  await AsyncStorage.setItem('workouter.scheme', 'dark');
  await AsyncStorage.setItem('workouter.look', 'day');
  await render(
    <LookProvider>
      <Probe />
    </LookProvider>,
  );
  expect(state()).toBe('light neutral');
  expect(Appearance.setColorScheme).not.toHaveBeenCalled();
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
  expect(screen.getByTestId('tinted').props.children).toBe('legs rgb(30, 106, 62)');
  // Outside the scope the app stays neutral: ink.
  expect(state()).toBe('light neutral');
  expect(action()).toBe('rgb(27, 26, 23)');

  await setPhoneScheme('dark');
  expect(screen.getByTestId('tinted').props.children).toBe('legs rgb(126, 196, 146)');
  expect(action()).toBe('rgb(236, 231, 220)');
});
