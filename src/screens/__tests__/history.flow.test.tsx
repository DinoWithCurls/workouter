import AsyncStorage from '@react-native-async-storage/async-storage';

import { ApiError, type Client } from '@/api/client';
import type { DayLog, DayPlan } from '@/api/schema';
import { appNavigation, renderApp, teardownApp } from '@/test/app';
import { act, fireEvent, screen } from '@testing-library/react-native';

/**
 * History, end to end: the real app with the network faked. Week 6 is the one being
 * trained; week 5 is past, with day 1 trained (one exercise swapped for another),
 * day 2 planned and never logged, and day 3 a rest day.
 */

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  teardownApp();
  jest.useRealTimers();
});

const pull: DayPlan = {
  day: 1,
  label: 'Pull',
  source: 'generated',
  exercises: [{ slotId: 'p', patternId: 'lat_pulldown', targetSets: 3, targetReps: '10-12', targetWeightKg: 30 }],
};
const push5: DayPlan = {
  day: 1,
  label: 'Chest & Shoulders',
  source: 'migrated',
  exercises: [
    { slotId: 'a', patternId: 'seated_chest_press', targetSets: 3, targetReps: '8-12', targetWeightKg: 40 },
    { slotId: 'b', patternId: 'face_pull', targetSets: 3, targetReps: '12-15', targetWeightKg: 20 },
  ],
};
const legs5: DayPlan = {
  day: 2,
  label: 'Legs',
  source: 'migrated',
  exercises: [{ slotId: 'c', patternId: 'leg_press', targetSets: 3, targetReps: '10-12', targetWeightKg: 80 }],
};
const push5log: DayLog = {
  day: 1,
  entries: [
    { slotId: 'a', patternId: 'seated_chest_press', sets: [{ weightKg: 40, reps: 12 }, { weightKg: 40, reps: 11 }, { weightKg: 40, reps: 10 }], outcome: 'completed' },
    { slotId: null, insteadOf: 'b', patternId: 'single_arm_row', sets: [{ weightKg: 20, reps: 12 }, { weightKg: 20, reps: 12 }], outcome: 'completed' },
  ],
};

const day = (n: number, type: string, plan: string, log: string) => ({
  day: n,
  type,
  label: type[0].toUpperCase() + type.slice(1),
  plan,
  log,
  offPlanAllowed: true,
});

const server = {
  weeks: async () => ({
    weeks: [
      { week: 5, plan: 'migrated', log: 'migrated', planDays: 2, phase: 'ease', trainedDays: 1, sets: 5 },
      { week: 6, plan: 'generated', planDays: 1, phase: 'build', trainedDays: 0, sets: 0 },
    ],
  }),
  week: async (w: number) =>
    w === 5
      ? { week: 5, phase: 'ease', days: [day(1, 'push', 'ready', 'partial'), day(2, 'legs', 'ready', 'none'), day(3, 'rest', 'none', 'none')] }
      : { week: 6, phase: 'build', days: [day(1, 'pull', 'ready', 'none')] },
  dayPlan: async (w: number, d: number) => (w === 6 ? pull : d === 1 ? push5 : d === 2 ? legs5 : null),
  dayLog: async (w: number, d: number) => (w === 5 && d === 1 ? { log: push5log, etag: '"1"' } : null),
} as unknown as Client;

/** The tab bar is native, with no JS to press; the tab change goes through the navigator. */
const openHistory = () => act(async () => appNavigation.navigate('Tabs', { screen: 'History' }));
const weekRows = () => screen.getAllByRole('button', { name: /^Week \d+, / });

it('lists the weeks newest first, opens a past one as plan against done, and the current one on Week', async () => {
  await AsyncStorage.clear();
  await renderApp(server);
  expect(await screen.findByRole('header', { name: 'Week 6' })).toBeOnTheScreen();

  await openHistory();
  expect(await screen.findByRole('header', { name: 'History' })).toBeOnTheScreen();
  expect(weekRows().map((r) => r.props.accessibilityLabel)).toEqual([
    'Week 6, this week. 0 of 1 day trained · 0 sets',
    'Week 5, lighter. 1 of 2 days trained · 5 sets',
  ]);

  await fireEvent.press(weekRows()[1]);
  expect(await screen.findByRole('header', { name: 'Week 5 · lighter' })).toBeOnTheScreen();
  expect(screen.getByText('1 of 2 days trained · 5 sets')).toBeOnTheScreen();
  expect(await screen.findByLabelText('Seated Chest Press: 40×12  40×11  40×10. 3 × 8–12 @ 40')).toBeOnTheScreen();
  expect(screen.getByLabelText('Face Pull: swapped for Single-Arm Row. 3 × 12–15 @ 20')).toBeOnTheScreen();
  expect(screen.getByLabelText('Single-Arm Row: 20×12  20×12. off-plan · instead of Face Pull')).toBeOnTheScreen();
  // A day is titled as its plan names it, else by the split's day type.
  expect(screen.getByRole('header', { name: 'Day 1 · Chest & Shoulders' })).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: 'Day 2 · Legs' })).toBeOnTheScreen();
  expect(await screen.findByText('Not logged')).toBeOnTheScreen();
  // The rest day is left out, and a week can't be deleted or filled in from here.
  expect(screen.queryByRole('header', { name: /^Day 3/ })).toBeNull();
  expect(screen.queryByText(/Delete|Fill in/)).toBeNull();

  await fireEvent.press(screen.getByRole('button', { name: 'Back to History' }));
  expect(appNavigation.getCurrentRoute()?.name).toBe('History');

  await fireEvent.press(weekRows()[0]);
  expect(appNavigation.getCurrentRoute()?.name).toBe('Week');
});

it('says so when the server has no weeks', async () => {
  await AsyncStorage.clear();
  await renderApp();
  await openHistory();
  expect(await screen.findByText('No weeks yet. A week shows up here once it’s planned.')).toBeOnTheScreen();
});

/* ------------------------------------------------------------- offline */

// An unreachable server is retried three times (about 7 s) before a screen says so.
const offline = () => Promise.reject(new ApiError(0, 'offline', 'Network request failed'));
const afterRetries = { timeout: 15_000 };

it('says when the server can’t be reached, and Try again reads the weeks once it can', async () => {
  await AsyncStorage.clear();
  let reachable = false;
  await renderApp({ ...server, weeks: () => (reachable ? server.weeks() : offline()) } as Client);
  await openHistory();

  expect(await screen.findByText('Can’t reach the server, and this phone hasn’t read your weeks yet.', {}, afterRetries)).toBeOnTheScreen();
  reachable = true;
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByRole('button', { name: /^Week 5, lighter\./ })).toBeOnTheScreen();
  expect(screen.queryByText(/Can’t reach/)).toBeNull();
}, 30_000);

it('says which part of a past week couldn’t be read', async () => {
  await AsyncStorage.clear();
  const dayPlan = (w: number, d: number) => (w === 5 && d === 2 ? offline() : server.dayPlan(w, d));
  await renderApp({ ...server, dayPlan } as Client);
  await openHistory();
  await fireEvent.press((await screen.findAllByRole('button', { name: /^Week 5, / }))[0]);

  // Day 1 reads; day 2's plan doesn't.
  expect(await screen.findByLabelText('Seated Chest Press: 40×12  40×11  40×10. 3 × 8–12 @ 40')).toBeOnTheScreen();
  expect(await screen.findByText('Can’t reach the server for this day.', {}, afterRetries)).toBeOnTheScreen();
  expect(screen.queryByText('Not logged')).toBeNull();
}, 30_000);

it('says when a past week itself can’t be read', async () => {
  await AsyncStorage.clear();
  const week = (w: number) => (w === 5 ? offline() : server.week(w));
  await renderApp({ ...server, week } as Client);
  await openHistory();
  await fireEvent.press((await screen.findAllByRole('button', { name: /^Week 5, / }))[0]);

  expect(await screen.findByRole('header', { name: 'Week 5 · lighter' })).toBeOnTheScreen();
  expect(await screen.findByText('Can’t reach the server, and this phone hasn’t read Week 5 yet.', {}, afterRetries)).toBeOnTheScreen();
}, 30_000);
