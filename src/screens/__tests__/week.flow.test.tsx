import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';

import { ApiError, type Client } from '@/api/client';
import type { DayPlan } from '@/api/schema';
import { validPlanJson } from '@/schema/__fixtures__/plan';
import { exerciseKey } from '@/store/log';
import { appNavigation, renderApp, teardownApp } from '@/test-app';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';

/**
 * Week, end to end: the real app with a week on the phone and the network faked.
 * Week 3: day 1 is Lateral Raise (3 × 12-15, 5 kg) and Shrug; day 2 Lat Pulldown;
 * day 3 Leg Press and Plank; day 4 Seated Chest Press; day 5 a treadmill walk.
 */

afterEach(teardownApp);

const set = (weightKg: number, reps: number) => ({ weightKg, reps });
const three = [set(5, 15), set(5, 15), set(5, 15)];

async function seed(exercises: Record<string, unknown> = {}) {
  await AsyncStorage.clear();
  await AsyncStorage.multiSet([
    ['workouter:plan:3', JSON.stringify(validPlanJson)],
    ['workouter:weeks', JSON.stringify([3])],
    ['workouter:currentWeek', '3'],
    ['workouter:draft:3', JSON.stringify({ week: 3, generalNotes: '', exercises })],
  ]);
}

const tab = (n: number) => screen.getByRole('tab', { name: new RegExp(`^Day ${n},`) });
const dayHeader = () => screen.getAllByRole('header')[1];
const resume = () => screen.queryByRole('button', { name: /^Resume / });
const back = () => fireEvent.press(screen.getByRole('button', { name: /^Back to Day/ }));

it('opens on the first day not done, and every tile shows its day', async () => {
  await seed();
  await renderApp();

  expect(await screen.findByRole('header', { name: 'Week 3' })).toBeOnTheScreen();
  expect(screen.getByText('build')).toBeOnTheScreen();
  expect(screen.getAllByRole('tab').map((t) => t.props.accessibilityLabel)).toEqual([
    'Day 1, Shoulders, planned',
    'Day 2, Pull, planned',
    'Day 3, Legs, planned',
    'Day 4, Push, planned',
    'Day 5, Full, planned',
    'Day 6, Rest, rest',
    'Day 7, Rest, rest',
  ]);
  expect(tab(1)).toBeSelected();
  expect(dayHeader()).toHaveAccessibleName('Day 1 · Shoulders & Traps');
  expect(screen.getByText('2 exercises')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Lateral Raise, 0 of 3 sets' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Shrug, 0 of 3 sets' })).toBeOnTheScreen();
  expect(screen.getByText('3 × 12–15')).toBeOnTheScreen();
  expect(resume()).toHaveAccessibleName('Resume Lateral Raise, set 1');
  expect(screen.getByText(/leg press goes up 5kg/)).toBeOnTheScreen();

  const titles = [
    'Day 1 · Shoulders & Traps',
    'Day 2 · Back & Biceps',
    'Day 3 · Legs & Core',
    'Day 4 · Chest & Triceps',
    'Day 5 · Full Body + Conditioning',
    'Day 6 · Rest',
    'Day 7 · Rest',
  ];
  for (const [i, title] of titles.entries()) {
    await fireEvent.press(tab(i + 1));
    expect(tab(i + 1)).toBeSelected();
    expect(dayHeader()).toHaveAccessibleName(title);
  }

  // Rest: no rows and nothing to resume.
  expect(screen.getByText('Rest day. Nothing to plan or log.')).toBeOnTheScreen();
  expect(resume()).toBeNull();
  expect(tab(1)).not.toBeSelected();

  await fireEvent.press(tab(5));
  expect(screen.getByRole('button', { name: 'Incline Treadmill Walk, 0 of 1 set' })).toBeOnTheScreen();

  await fireEvent.press(tab(3));
  expect(screen.getByRole('button', { name: 'Leg Press, 0 of 3 sets' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Plank, 0 of 3 sets' })).toBeOnTheScreen();
  expect(resume()).toHaveAccessibleName('Resume Leg Press, set 1');
});

it('Resume and the rows open Logging, and the day follows what was logged', async () => {
  await seed();
  await renderApp();

  await fireEvent.press(await screen.findByRole('button', { name: 'Resume Lateral Raise, set 1' }));
  expect(screen.getByRole('header', { name: 'Lateral Raise' })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: /^Log set 1/ }));
  await back();

  expect(dayHeader()).toHaveAccessibleName('Day 1 · Shoulders & Traps');
  expect(screen.getByText('0 of 2 done')).toBeOnTheScreen();
  expect(screen.getByText('5×15')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Lateral Raise, 1 of 3 sets' })).toBeOnTheScreen();
  expect(resume()).toHaveAccessibleName('Resume Lateral Raise, set 2');
  expect(tab(1)).toHaveAccessibleName('Day 1, Shoulders, started');

  await fireEvent.press(screen.getByRole('button', { name: 'Shrug, 0 of 3 sets' }));
  expect(screen.getByRole('header', { name: 'Shrug' })).toBeOnTheScreen();
  await back();

  // A row on another day opens that day's exercise.
  await fireEvent.press(tab(2));
  await fireEvent.press(screen.getByRole('button', { name: 'Lat Pulldown, 0 of 3 sets' }));
  expect(screen.getByRole('header', { name: 'Lat Pulldown' })).toBeOnTheScreen();
  expect(appNavigation.getCurrentRoute()?.params).toEqual({ day: 2, exerciseIndex: 0 });
});

it('Resume goes past a finished exercise to the next one, on its next set', async () => {
  await seed({
    [exerciseKey(1, 0)]: { sets: [], outcome: 'skipped', notes: '' },
    [exerciseKey(1, 1)]: { sets: [set(20, 12)], notes: '' },
  });
  await renderApp();

  await fireEvent.press(await screen.findByRole('button', { name: 'Resume Shrug, set 2' }));
  expect(screen.getByRole('header', { name: 'Shrug' })).toBeOnTheScreen();
  expect(appNavigation.getCurrentRoute()?.params).toEqual({ day: 1, exerciseIndex: 1 });
});

it('once a day is done, asks for the missing How it felt and goes to each in turn', async () => {
  // Day 1 trained in full, How it felt never answered. The week opens on day 2.
  await seed({
    [exerciseKey(1, 0)]: { sets: three, notes: '' },
    [exerciseKey(1, 1)]: { sets: [set(20, 12), set(20, 12), set(20, 12)], notes: '' },
  });
  await renderApp();

  expect(await screen.findByRole('tab', { name: 'Day 1, Shoulders, done' })).toBeOnTheScreen();
  expect(dayHeader()).toHaveAccessibleName('Day 2 · Back & Biceps');
  expect(screen.queryByText(/How it felt is missing/)).toBeNull();

  await fireEvent.press(tab(1));
  expect(screen.getByText('done')).toBeOnTheScreen();
  expect(resume()).toBeNull();
  expect(screen.getByText('How it felt is missing on Lateral Raise and Shrug. The next plan is built from it.')).toBeOnTheScreen();

  await fireEvent.press(screen.getByText('Go to Lateral Raise ›'));
  expect(screen.getByRole('header', { name: 'Lateral Raise' })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'It felt Hard' }));
  await back();

  expect(screen.getByText('How it felt is missing on Shrug. The next plan is built from it.')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Go to Shrug ›'));
  expect(screen.getByRole('header', { name: 'Shrug' })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'It felt Moderate' }));
  await back();

  expect(screen.queryByText(/How it felt is missing/)).toBeNull();
});

/* -------------------------------------------------------------- export */

async function openExport() {
  await act(async () => appNavigation.navigate('Tabs', { screen: 'You', params: { screen: 'YouHome' } }));
  await fireEvent.press(screen.getByRole('button', { name: 'Settings' }));
  await fireEvent.press(screen.getByRole('button', { name: /^Export this week's log/ }));
}

it('Export in Settings: nothing logged, then How it felt first, then the log', async () => {
  await seed();
  await renderApp();
  await screen.findByRole('header', { name: 'Week 3' });

  await openExport();
  expect(screen.getByText('Nothing logged yet')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'OK' }));
  expect(screen.queryByText('Nothing logged yet')).toBeNull();
});

it('Export sends him to the exercise missing How it felt', async () => {
  await seed({ [exerciseKey(1, 1)]: { sets: [set(20, 12)], notes: '' } });
  await renderApp();
  await screen.findByRole('header', { name: 'Week 3' });

  await openExport();
  expect(screen.getByText('Rate how it felt first')).toBeOnTheScreen();
  expect(screen.getByText(/1 exercise has sets logged but no difficulty rating: Shrug\./)).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'TAKE ME THERE' }));
  expect(screen.getByRole('header', { name: 'Shrug' })).toBeOnTheScreen();
  expect(appNavigation.getCurrentRoute()?.params).toEqual({ day: 1, exerciseIndex: 1 });
});

it('Export copies the week as JSON', async () => {
  const copy = jest.spyOn(Clipboard, 'setStringAsync').mockResolvedValue(true);
  await seed({ [exerciseKey(1, 0)]: { sets: three, difficulty: 'hard', notes: '' } });
  await renderApp();
  await screen.findByRole('header', { name: 'Week 3' });

  await openExport();
  expect(screen.getByText('Export week 3')).toBeOnTheScreen();
  expect(screen.getByText(/^1 exercise across 1 day\./)).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: /^Copy JSON/ }));

  expect(await screen.findByText('Copied')).toBeOnTheScreen();
  const sent = JSON.parse(copy.mock.calls[0][0]);
  expect(sent).toMatchObject({ week: 3, days: [{ dayNumber: 1, exercises: [{ patternId: 'lateral_raise', difficulty: 'hard' }] }] });
  await fireEvent.press(screen.getByRole('button', { name: 'DONE' }));
  expect(screen.queryByText('Copied')).toBeNull();
  copy.mockRestore();
});

/* ------------------------------------------------- a week from the server */

/** Week 6 on the server: day 1 not planned, day 2 planned, day 3 being planned, day 4 rest. */
const pull: DayPlan = {
  day: 2,
  label: 'Pull',
  source: 'generated',
  exercises: [
    { slotId: 's1', patternId: 'lat_pulldown', targetSets: 3, targetReps: '10-12', targetWeightKg: 30, restSeconds: 90 },
  ],
};

function server(putDayLog: jest.Mock) {
  return {
    weeks: async () => ({ weeks: [{ week: 6, plan: 'generated', planDays: 1 }] }),
    week: async () => ({
      week: 6,
      phase: 'build',
      days: [
        { day: 1, type: 'push', label: 'Push', plan: 'none', log: 'none', offPlanAllowed: true },
        { day: 2, type: 'pull', label: 'Pull', plan: 'ready', log: 'none', offPlanAllowed: true },
        { day: 3, type: 'legs', label: 'Legs', plan: 'planning', log: 'none', offPlanAllowed: true },
        { day: 4, type: 'rest', label: 'Rest', plan: 'none', log: 'none', offPlanAllowed: true },
      ],
    }),
    dayPlan: async () => pull,
    dayLog: async () => null,
    putDayLog,
  } as unknown as Client;
}

it("shows the server's unplanned days, and says when a day's sets couldn't be sent", async () => {
  await AsyncStorage.clear();
  const putDayLog = jest
    .fn()
    .mockRejectedValueOnce(new ApiError(400, 'bad_request', 'no'))
    .mockResolvedValue({ etag: '"1"', stored: { stored: true, week: 6, day: 2, changed: true } });
  await renderApp(server(putDayLog));

  expect(await screen.findByRole('header', { name: 'Week 6' })).toBeOnTheScreen();
  await waitFor(() => expect(tab(3)).toHaveAccessibleName('Day 3, Legs, planning'));
  expect(screen.getAllByRole('tab').map((t) => t.props.accessibilityLabel)).toEqual([
    'Day 1, Push, not planned',
    'Day 2, Pull, planned',
    'Day 3, Legs, planning',
    'Day 4, Rest, rest',
    'Day 5, Rest, rest',
    'Day 6, Rest, rest',
    'Day 7, Rest, rest',
  ]);
  expect(dayHeader()).toHaveAccessibleName('Day 2 · Pull');

  await fireEvent.press(tab(1));
  expect(dayHeader()).toHaveAccessibleName('Day 1 · Push');
  expect(screen.getByText('not planned')).toBeOnTheScreen();
  expect(screen.getByText("Day 1 · Push isn't planned yet.")).toBeOnTheScreen();
  await fireEvent.press(tab(3));
  expect(screen.getByText('Being planned now. You can train another day meanwhile.')).toBeOnTheScreen();

  // A set on day 2; the server refuses the first send.
  await fireEvent.press(tab(2));
  await fireEvent.press(screen.getByRole('button', { name: 'Resume Lat Pulldown, set 1' }));
  await fireEvent.press(screen.getByRole('button', { name: /^Log set 1/ }));
  await back();

  const line = await screen.findByText("Couldn't send Day 2's sets. Trying again on its own.", {}, { timeout: 4000 });
  expect(line).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
  await waitFor(() => expect(putDayLog).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(screen.queryByText(/Couldn't send/)).toBeNull());
  expect(within(screen.getByRole('button', { name: /^Lat Pulldown/ })).getByText('30×12')).toBeOnTheScreen();
});
