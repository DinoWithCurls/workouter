import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';

import { armThrowOnNextScreen, disarmThrow } from '@/components/screen-boundary';
import { validPlanJson } from '@/schema/__fixtures__/plan';
import { exerciseKey } from '@/store/log';
import { appNavigation, renderApp, teardownApp } from '@/test/app';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

/**
 * Recovery, end to end: the real app with a week on the phone. A screen is made to
 * throw by the development row in Settings, which is also how it is seen on a phone.
 */

// React reports a caught render error on the console; every test here causes one on purpose.
let quiet: jest.SpyInstance;
beforeEach(() => {
  quiet = jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  quiet.mockRestore();
  disarmThrow();
  (globalThis as { __DEV__?: boolean }).__DEV__ = true;
  teardownApp();
});

const set = (weightKg: number, reps: number) => ({ weightKg, reps });
const sets = (n: number) => ({ sets: Array.from({ length: n }, () => set(35, 10)), notes: '' });

/** Week 3 with 2 sets logged on day 1 and 7 on day 2. */
async function seed(exercises: Record<string, unknown> = { [exerciseKey(1, 0)]: sets(2), [exerciseKey(2, 0)]: sets(7) }) {
  await AsyncStorage.clear();
  await AsyncStorage.multiSet([
    ['workouter:plan:3', JSON.stringify(validPlanJson)],
    ['workouter:weeks', JSON.stringify([3])],
    ['workouter:currentWeek', '3'],
    ['workouter:draft:3', JSON.stringify({ week: 3, generalNotes: '', exercises })],
  ]);
}

const openLogging = (day: number) => act(async () => appNavigation.navigate('Logging', { day, exerciseIndex: 0 }));
const title = () => screen.getByRole('header');
const route = () => appNavigation.getCurrentRoute();

describe('a screen that throws', () => {
  it('is replaced by Recovery, which names the day and counts what is saved on it', async () => {
    await seed();
    await renderApp();
    await screen.findByRole('header', { name: 'Week 3' });

    armThrowOnNextScreen();
    await openLogging(2);

    expect(await screen.findByRole('header', { name: 'Something broke showing Day 2' })).toBeOnTheScreen();
    expect(await screen.findByText("Nothing you logged is lost. Day 2's 7 sets are saved on this phone and will still sync.")).toBeOnTheScreen();
    expect(screen.getByText(/Trying again usually fixes it/)).toBeOnTheScreen();
    // No tab bar, and no part of the screen that broke.
    expect(screen.queryByRole('header', { name: 'Week 3' })).toBeNull();
    expect(screen.queryByRole('tab')).toBeNull();
  });

  it('writes the log to storage before it says it is saved, and counts what came back', async () => {
    await seed({});
    await renderApp();
    await screen.findByRole('header', { name: 'Week 3' });
    await fireEvent.press(screen.getByRole('button', { name: 'Resume Lateral Raise, set 1' }));
    await fireEvent.press(screen.getByRole('button', { name: /^Log set 1/ }));

    armThrowOnNextScreen();
    await openLogging(1);

    expect(await screen.findByText("Nothing you logged is lost. Day 1's 1 set is saved on this phone and will still sync.")).toBeOnTheScreen();
    const stored = JSON.parse((await AsyncStorage.getItem('workouter:draft:3')) as string);
    expect(stored.exercises[exerciseKey(1, 0)].sets).toHaveLength(1);
  });

  it('says nothing is at risk when nothing is logged yet', async () => {
    await seed({});
    await renderApp();
    await screen.findByRole('header', { name: 'Week 3' });

    armThrowOnNextScreen();
    await openLogging(3);

    expect(await screen.findByText('Nothing is logged on Day 3 yet, so nothing is at risk.')).toBeOnTheScreen();
  });

  it('counts the week’s sets, and names the tab, when it is Tabs that broke', async () => {
    await seed();
    await renderApp();
    await screen.findByRole('header', { name: 'Week 3' });

    armThrowOnNextScreen();
    await act(async () => appNavigation.navigate('Tabs', { screen: 'History' }));

    expect(await screen.findByRole('header', { name: 'Something broke showing History' })).toBeOnTheScreen();
    expect(await screen.findByText("Nothing you logged is lost. Week 3's 9 sets are saved on this phone and will still sync.")).toBeOnTheScreen();
  });

  it('claims no number when the log cannot be read back', async () => {
    await seed();
    await renderApp();
    await screen.findByRole('header', { name: 'Week 3' });
    const getItem = AsyncStorage.getItem as jest.Mock;
    const real = getItem.getMockImplementation()!;
    getItem.mockImplementation((key: string) => (key.startsWith('workouter:draft') ? Promise.reject(new Error('unreadable')) : real(key)));

    try {
      armThrowOnNextScreen();
      await openLogging(2);
      expect(await screen.findByRole('header', { name: 'Something broke showing Day 2' })).toBeOnTheScreen();
      expect(await screen.findByText("Your log is kept on this phone, so this shouldn't have touched it.")).toBeOnTheScreen();
      expect(screen.queryByText(/Nothing you logged is lost/)).toBeNull();
      expect(screen.queryByText(/at risk/)).toBeNull();
    } finally {
      getItem.mockImplementation(real);
    }
  });

  it('Try again remounts that screen and nothing else', async () => {
    await seed();
    await renderApp();
    await screen.findByRole('header', { name: 'Week 3' });
    await openLogging(2);
    expect(await screen.findByRole('header', { name: 'Lat Pulldown' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: /^Back to Day/ }));

    armThrowOnNextScreen();
    await openLogging(2);
    await screen.findByRole('header', { name: 'Something broke showing Day 2' });
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('header', { name: 'Lat Pulldown' })).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: /Something broke/ })).toBeNull();
    // Where the user was is as they left it: back goes to Week, which never broke.
    await fireEvent.press(screen.getByRole('button', { name: /^Back to Day/ }));
    expect(route()?.name).toBe('Week');
  });

  it('Copy details puts the error, the screen and its params, the version and the stacks on the clipboard', async () => {
    await seed();
    const copy = jest.spyOn(Clipboard, 'setStringAsync').mockResolvedValue(true);
    await renderApp();
    await screen.findByRole('header', { name: 'Week 3' });
    armThrowOnNextScreen();
    await openLogging(2);
    await screen.findByRole('header', { name: 'Something broke showing Day 2' });

    await fireEvent.press(screen.getByRole('button', { name: 'Copy details' }));

    expect(copy).toHaveBeenCalledTimes(1);
    const text = copy.mock.calls[0][0] as string;
    expect(text).toContain('workouter 1.0.0');
    expect(text).toContain('Screen: Logging {"day":2,"exerciseIndex":0}');
    expect(text).toContain('Error: Thrown on purpose');
    expect(text).toMatch(/Component stack:\n\s+at /);
    expect(await screen.findByText('Copied. Paste it into a bug report.')).toBeOnTheScreen();
    copy.mockRestore();
  });

  it('Copy details says it could not copy when the clipboard refuses', async () => {
    await seed();
    const copy = jest.spyOn(Clipboard, 'setStringAsync').mockRejectedValueOnce(new Error('clipboard unavailable'));
    await renderApp();
    await screen.findByRole('header', { name: 'Week 3' });
    armThrowOnNextScreen();
    await openLogging(2);
    await screen.findByRole('header', { name: 'Something broke showing Day 2' });

    await fireEvent.press(screen.getByRole('button', { name: 'Copy details' }));

    expect(copy).toHaveBeenCalledTimes(1);
    expect(await screen.findByText("Couldn't copy")).toBeOnTheScreen();
    expect(screen.queryByText('Copied. Paste it into a bug report.')).toBeNull();
    copy.mockRestore();
  });
});

describe('the development row in Settings', () => {
  const openSettings = async () => {
    await act(async () => appNavigation.navigate('Tabs', { screen: 'You', params: { screen: 'YouHome' } }));
    await fireEvent.press(screen.getByRole('button', { name: 'Settings' }));
  };

  it('breaks the next screen that opens, whichever it is', async () => {
    await seed();
    await renderApp();
    await screen.findByRole('header', { name: 'Week 3' });
    await openSettings();

    await fireEvent.press(screen.getByRole('button', { name: /Throw on next screen/ }));
    expect(screen.getByText('Armed: the next screen you open breaks.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: /Paste a plan/ }));

    expect(await screen.findByRole('header', { name: 'Something broke showing Paste a plan' })).toBeOnTheScreen();
    expect(title()).toBeOnTheScreen();
  });

  it('is not there in a release build, and arming it there breaks nothing', async () => {
    await seed();
    await renderApp();
    await screen.findByRole('header', { name: 'Week 3' });
    (globalThis as { __DEV__?: boolean }).__DEV__ = false;
    await openSettings();

    expect(screen.getByRole('header', { name: 'Settings' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /Throw on next screen/ })).toBeNull();

    armThrowOnNextScreen();
    await openLogging(2);
    expect(await screen.findByRole('header', { name: 'Lat Pulldown' })).toBeOnTheScreen();
    await waitFor(() => expect(screen.queryByRole('header', { name: /Something broke/ })).toBeNull());
  });
});
