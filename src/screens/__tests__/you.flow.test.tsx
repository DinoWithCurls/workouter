import AsyncStorage from '@react-native-async-storage/async-storage';
import { StyleSheet } from 'react-native';

import { ApiError, type Client } from '@/api/client';
import type { Profile } from '@/api/schema';
import { validPlanJson } from '@/schema/__fixtures__/plan';
import { appNavigation, emptyServer, renderApp, teardownApp } from '@/test-app';
import { paint } from '@/theme/looks';
import { advance } from '@/test-utils';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';

/**
 * You and Settings, end to end: the real app with the network faked. The profile is
 * made up: a hold, an issue whose handling is too long to show whole, a movement
 * never planned, and two cleared issues.
 */

afterEach(() => {
  teardownApp();
  jest.useRealTimers();
});

const LONG = 'Hold every pressing load where it is and prefer a machine to free weights. ' + 'Warm-ups are welcome. '.repeat(5);

const profile: Profile = {
  body: { heightCm: 180, weightKg: 80, trainingAge: 'two years' },
  goals: ['build strength'],
  schedule: { split: ['push', 'pull', 'legs', 'rest'], daysPerWeek: 3, sessionBudget: { weekday: { minutes: 60 } } },
  holds: [{ id: 'hold-all', said: '2026-10-03', level: 'hold', scope: 'everything', text: 'No increases for now.', endsWhen: 'he says so' }],
  openIssues: [{ id: 'sore-shoulder-2026-10', reported: '2026-10-02', week: 6, text: 'Shoulder aches.', handling: LONG, clearsWhen: 'Two sessions without it.' }],
  excludedMovements: [{ patternId: 'deadlift', reason: 'Lower back.', prescribeInstead: 'chest_supported_row' }],
  retiredIssues: [
    { id: 'old-wrist', text: 'Wrist sore.', retired: '2026-09-01', why: 'It settled.' },
    { id: 'old-knee', text: 'Knee.', retired: '2026-09-20' },
  ],
};

const server = (overrides: Partial<Client> = {}) =>
  ({
    ...emptyServer,
    profile: async () => profile,
    profileView: async () => ({ profile, names: {} }),
    ...overrides,
  }) as Client;

const openYou = () => act(async () => appNavigation.navigate('Tabs', { screen: 'You', params: { screen: 'YouHome' } }));
const card = (title: string) => screen.getByRole('header', { name: title }).parent!;

it('says what each section is, and its text buttons say what they do', async () => {
  await AsyncStorage.clear();
  await renderApp(server());
  await openYou();

  expect(await screen.findByText('The coach reads everything here before every plan.')).toBeOnTheScreen();
  expect(screen.getByText('Stays this way until you change it.')).toBeOnTheScreen();
  expect(screen.getByText('Every change is kept, so the coach knows what was true in any week.')).toBeOnTheScreen();
  const cleared = () => screen.getByRole('button', { name: 'Cleared (2)' });
  expect(within(cleared()).getByText('Show')).toBeOnTheScreen();
  await fireEvent.press(cleared());
  expect(within(cleared()).getByText('Hide')).toBeOnTheScreen();
  expect(within(screen.getByRole('button', { name: 'More about Sore shoulder' })).getByText('More')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'More about Sore shoulder' }));
  expect(within(screen.getByRole('button', { name: 'Less about Sore shoulder' })).getByText('Less')).toBeOnTheScreen();
});

it('shows what shapes his training, what the coach does with each, what cleared, and the profile', async () => {
  await AsyncStorage.clear();
  await renderApp(server());
  await openYou();

  expect(await screen.findByRole('header', { name: 'Right now' })).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: 'Always' })).toBeOnTheScreen();
  expect(screen.getAllByRole('header').map((h) => h.props.children)).toEqual(
    expect.arrayContaining(['No increases for now.', 'Sore shoulder', 'Deadlift']),
  );
  expect(within(card('No increases for now.')).getByText('The coach Keeps them, adds no weight')).toBeOnTheScreen();
  expect(within(card('Deadlift')).getByText('Instead Chest-Supported Row')).toBeOnTheScreen();

  // The issue's handling is clamped until More.
  const handling = () => within(card('Sore shoulder')).getByText(`The coach ${LONG}`);
  expect(handling()).toHaveProp('numberOfLines', 3);
  await fireEvent.press(screen.getByRole('button', { name: 'More about Sore shoulder' }));
  expect(handling().props.numberOfLines).toBeUndefined();
  await fireEvent.press(screen.getByRole('button', { name: 'Less about Sore shoulder' }));
  // A card with nothing long has no More.
  expect(screen.queryByRole('button', { name: /about Deadlift/ })).toBeNull();

  // Cleared is collapsed until asked for.
  expect(screen.queryByRole('header', { name: 'Old wrist' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Cleared (2)' }));
  expect(screen.getByRole('header', { name: 'Old wrist' })).toBeOnTheScreen();
  expect(within(card('Old wrist')).getByText('Why It settled.')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Cleared (2)' }));
  expect(screen.queryByRole('header', { name: 'Old wrist' })).toBeNull();

  expect(screen.getByText('Away · not set')).toBeOnTheScreen();
  expect(screen.getByText('80 kg')).toBeOnTheScreen();
  expect(screen.getByText('180 cm')).toBeOnTheScreen();
  expect(screen.getByText('Push, Pull, Legs, Rest')).toBeOnTheScreen();
  expect(screen.getByText('Weekday 60 min')).toBeOnTheScreen();
});

it('says when the profile can’t be read, and Try again reads it once it can', async () => {
  jest.useFakeTimers();
  await AsyncStorage.clear();
  let reachable = false;
  const read = <T,>(value: T) => (reachable ? Promise.resolve(value) : Promise.reject(new ApiError(0, 'offline', 'no')));
  await renderApp(server({ profile: () => read(profile), profileView: () => read({ profile, names: {} }) }));
  await openYou();

  expect(await screen.findByText('Can’t reach the server, and this phone hasn’t read your profile yet.', {}, { timeout: 15_000 })).toBeOnTheScreen();
  reachable = true;
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByRole('header', { name: 'Sore shoulder' })).toBeOnTheScreen();
});

/* ---------------------------------------------------------------- Settings */

async function seedWeek() {
  await AsyncStorage.clear();
  await AsyncStorage.multiSet([
    ['workouter:plan:3', JSON.stringify(validPlanJson)],
    ['workouter:weeks', JSON.stringify([3])],
    ['workouter:currentWeek', '3'],
  ]);
}

const openSettings = async () => {
  await openYou();
  await fireEvent.press(await screen.findByRole('button', { name: 'Settings' }));
};

// There is one look: Settings offers light or dark and nothing about how the app
// looks, and the light/dark pick is kept and drawn again after a restart.
it('offers light or dark and no look picker, and keeps the pick across a restart', async () => {
  await seedWeek();
  await AsyncStorage.setItem('workouter.scheme', 'light');
  const first = await renderApp(server());
  await openSettings();
  expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked();
  expect(screen.queryByRole('radio', { name: /Floor|Day colour|Ledger/ })).toBeNull();
  expect(screen.queryByText('Look')).toBeNull();

  await fireEvent.press(screen.getByRole('radio', { name: 'Dark' }));
  expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked();
  await waitFor(async () => expect(await AsyncStorage.getItem('workouter.scheme')).toBe('dark'));
  await first.unmount();
  teardownApp();

  await renderApp(server());
  await openSettings();
  expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked();
  const ink = StyleSheet.flatten(screen.getByRole('header', { name: 'Settings' }).props.style).color;
  expect(ink).toBe(paint('ink', 'dark'));
});

// Tabs out of sight are frozen: light/dark from Settings leaves Week as it was, and
// Week catches up when it is shown again.
it('switches to dark without redrawing the Week tab until it is shown', async () => {
  await seedWeek();
  await AsyncStorage.setItem('workouter.scheme', 'light');
  await renderApp(server());
  const week = () => screen.getByRole('header', { name: 'Week 3', hidden: true });
  const ink = (el: ReturnType<typeof week>) => StyleSheet.flatten(el.props.style).color;
  const light = paint('ink', 'light');
  const dark = paint('ink', 'dark');
  expect(ink(week())).toBe(light);

  await openSettings();
  // A hidden tab freezes 200 ms after it is hidden, once its slide has run.
  await act(() => new Promise((resolve) => setTimeout(resolve, 250)));
  await fireEvent.press(screen.getByRole('radio', { name: 'Dark' }));
  expect(ink(screen.getByRole('header', { name: 'Settings' }))).toBe(dark);
  expect(ink(week())).toBe(light);

  await act(async () => appNavigation.navigate('Tabs', { screen: 'Week' }));
  expect(ink(week())).toBe(dark);
});

it('turns the rest timer off for Logging, and remembers it', async () => {
  await seedWeek();
  await renderApp(server());

  // On by default: a set starts the rest.
  await fireEvent.press(await screen.findByRole('button', { name: /^Lateral Raise, 0 of 3 sets/ }));
  await fireEvent.press(screen.getByRole('button', { name: /^Log set 1/ }));
  expect(screen.getByLabelText(/^Rest /)).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: /^Back to Day/ }));

  await openSettings();
  const timer = screen.getByRole('switch', { name: 'Rest timer' });
  expect(timer).toBeChecked();
  await fireEvent.press(timer);
  expect(screen.getByRole('switch', { name: 'Rest timer' })).not.toBeChecked();
  expect(await AsyncStorage.getItem('workouter.restTimer')).toBe('off');
  expect(screen.getByText('kg')).toBeOnTheScreen();

  await act(async () => appNavigation.navigate('Logging', { day: 1, exerciseIndex: 0 }));
  await fireEvent.press(screen.getByRole('button', { name: /^Log set 2/ }));
  expect(screen.queryByLabelText(/^Rest /)).toBeNull();
});

it('starts with the rest timer off when it was turned off before', async () => {
  await seedWeek();
  await AsyncStorage.setItem('workouter.restTimer', 'off');
  await renderApp(server());
  await openSettings();
  await waitFor(() => expect(screen.getByRole('switch', { name: 'Rest timer' })).not.toBeChecked());
});

/** The server's week 6, with day 2 planned and nothing of it logged there. */
const weekSix = (putDayLog: jest.Mock, weeks: Client['weeks'] = async () => ({ weeks: [listed(6)] })) =>
  server({
    weeks,
    week: async () => ({ week: 6, phase: 'build', days: [{ day: 2, type: 'pull', label: 'Pull', plan: 'ready', log: 'none', offPlanAllowed: true }] }),
    dayPlan: async () => ({
      day: 2,
      label: 'Pull',
      source: 'generated',
      exercises: [{ slotId: 's1', patternId: 'lat_pulldown', targetSets: 3, targetReps: '10-12', targetWeightKg: 30 }],
    }),
    dayLog: async () => null,
    putDayLog,
  });

const listed = (week: number) => ({ week, plan: 'generated' as const, planDays: 1, phase: 'build', trainedDays: 0, sets: 0 });

/** Week 6 from the server, with a set logged here on day 2 that hasn't reached it. */
async function waitingDay(completed: string[], put: jest.Mock) {
  await AsyncStorage.clear();
  await AsyncStorage.multiSet([
    // Only the phone's week is counted: a day of an older one isn't.
    ['workouter:unsent', JSON.stringify({ '6:2': 1, '3:1': 4 })],
    ['workouter:completed', JSON.stringify(completed)],
    ['workouter:draft:6', JSON.stringify({ week: 6, generalNotes: '', exercises: { '2:0': { sets: [{ weightKg: 30, reps: 10 }], completed: false, notes: '' } } })],
  ]);
  await renderApp(weekSix(put));
  expect(await screen.findByRole('header', { name: 'Week 6' })).toBeOnTheScreen();
  await openSettings();
}

/** The app started again on what the last launch left on the phone, with no weeks list kept. */
async function relaunch(next: Client) {
  await screen.unmount();
  teardownApp();
  await renderApp(next);
  expect(await screen.findByRole('header', { name: 'Week 6' })).toBeOnTheScreen();
  await openSettings();
}

it('says a completed day is waiting to send, and Send now sends it', async () => {
  jest.useFakeTimers();
  // Refused once: a refusal isn't retried on its own until much later, so only Send now sends it again.
  let up = false;
  const putDayLog = jest.fn(async () => {
    if (!up) throw new ApiError(400, 'invalid', 'refused');
    return { etag: '"1"', stored: { stored: true, week: 6, day: 2, changed: true } };
  });
  await waitingDay(['6:2'], putDayLog);

  expect(await screen.findByText('Day 2 is waiting to send.')).toBeOnTheScreen();
  await waitFor(() => expect(putDayLog).toHaveBeenCalled(), { timeout: 5_000 });
  up = true;
  await fireEvent.press(screen.getByRole('button', { name: 'Send now' }));
  expect(await screen.findByText('Everything is sent.', {}, { timeout: 5_000 })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Send now' })).toBeNull();
});

it('says a day in progress is sent when completed, and Send now sends it anyway', async () => {
  jest.useFakeTimers();
  const putDayLog = jest.fn(async () => ({ etag: '"1"', stored: { stored: true, week: 6, day: 2, changed: true } }));
  await waitingDay([], putDayLog);

  expect(
    await screen.findByText("Day 2 is in progress on this phone; it's sent when you complete it."),
  ).toBeOnTheScreen();
  await advance(60_000);
  expect(putDayLog).not.toHaveBeenCalled();

  await fireEvent.press(screen.getByRole('button', { name: 'Send now' }));
  expect(await screen.findByText('Everything is sent.')).toBeOnTheScreen();
  expect(putDayLog).toHaveBeenCalledTimes(1);
});

it('says everything is sent when the phone and the server are in step', async () => {
  await AsyncStorage.clear();
  await renderApp(weekSix(jest.fn()));
  expect(await screen.findByRole('header', { name: 'Week 6' })).toBeOnTheScreen();
  await openSettings();
  expect(await screen.findByText('Everything is sent.')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Send now' })).toBeNull();
});

it("says it can't reach the server when the server refuses the phone, and keeps Send now", async () => {
  jest.useFakeTimers();
  await waitingDay(['6:2'], jest.fn(() => new Promise(() => {})));
  // A refusal isn't kept, so this launch has no weeks list at all.
  const weeks = jest.fn(async () => {
    throw new ApiError(401, 'unauthorized', 'missing or wrong bearer token');
  });
  await relaunch(weekSix(jest.fn(), weeks));

  expect(await screen.findByText("Can't reach the server. Day 2 is waiting to send.")).toBeOnTheScreen();
  const reads = weeks.mock.calls.length;
  await fireEvent.press(screen.getByRole('button', { name: 'Send now' }));
  await waitFor(() => expect(weeks.mock.calls.length).toBeGreaterThan(reads));
  expect(screen.getByText("Can't reach the server. Day 2 is waiting to send.")).toBeOnTheScreen();
});

it("says it can't reach the server when it is down and nothing was kept, and Send now sends once it is back", async () => {
  jest.useFakeTimers();
  await waitingDay(['6:2'], jest.fn(() => new Promise(() => {})));
  let up = false;
  const weeks = async () => {
    if (!up) throw new ApiError(0, 'offline', 'Network request failed');
    return { weeks: [listed(6)] };
  };
  const putDayLog = jest.fn(async () => ({ etag: '"1"', stored: { stored: true, week: 6, day: 2, changed: true } }));
  await relaunch(weekSix(putDayLog, weeks));

  // The read is tried a few times before it counts as failed.
  await advance(10_000);
  expect(screen.getByText("Can't reach the server. Day 2 is waiting to send.")).toBeOnTheScreen();
  expect(putDayLog).not.toHaveBeenCalled();

  up = true;
  await fireEvent.press(screen.getByRole('button', { name: 'Send now' }));
  expect(await screen.findByText('Everything is sent.', {}, { timeout: 5_000 })).toBeOnTheScreen();
  expect(putDayLog).toHaveBeenCalledTimes(1);
});

it("counts the phone's week while a newer one is listed and not yet brought in", async () => {
  jest.useFakeTimers();
  await waitingDay([], jest.fn());
  const next = weekSix(jest.fn(), async () => ({ weeks: [listed(6), listed(7)] }));
  const six = next.week;
  // Week 7 is still being read, so the phone stays on week 6.
  let read = () => {};
  const seven = new Promise<void>((r) => (read = r));
  const week = async (w: number) => {
    if (w === 7) await seven;
    return six(w);
  };
  await relaunch({ ...next, week } as Client);

  expect(await screen.findByText("Day 2 is in progress on this phone; it's sent when you complete it.")).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Send now' })).toBeOnTheScreen();
  // A read left hanging keeps Jest from exiting.
  read();
  await advance(5_000);
});
