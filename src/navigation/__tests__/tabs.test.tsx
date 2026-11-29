import AsyncStorage from '@react-native-async-storage/async-storage';

import { emptyServer, renderApp, teardownApp } from '@/test/app';
import { setPhoneScheme } from '@/test/phone';
import { paint } from '@/theme/looks';
import { screen } from '@testing-library/react-native';

afterEach(teardownApp);

/** The native tab bar takes its fill from `tabBarStyle` as `barTintColor`. */
const barFill = () => screen.container.queryAll((n) => String(n.type) === 'RNCTabView')[0].props.barTintColor;

describe('Tab bar', () => {
  it('is filled with the ground colour, in light and in dark', async () => {
    for (const [scheme, rgb] of [['light', 'rgb(244, 241, 233)'], ['dark', 'rgb(23, 22, 19)']] as const) {
      await AsyncStorage.clear();
      await setPhoneScheme(scheme);
      const view = await renderApp(emptyServer);
      await screen.findByText('No plan yet');
      expect(barFill()).toBe(rgb);
      expect(barFill()).toBe(paint('ground', scheme));
      await view.unmount();
      teardownApp();
    }
  });
});
