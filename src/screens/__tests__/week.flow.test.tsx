import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import { StyleSheet } from 'react-native';

import { ApiError, type Client } from '@/api/client';
import type { DayLog, DayPlan } from '@/api/schema';
import { validPlanJson } from '@/schema/__fixtures__/plan';
import { exerciseKey } from '@/store/log';
import { retrySends } from '@/sync/server-sync';
import { appNavigation, renderApp, teardownApp } from '@/test/app';
import { paint } from '@/theme/looks';
import { advance } from '@/test/render';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';

/**
 * Week, end to end: the real app with a week on the phone and the network faked.
 * Week 3: day 1 is Lateral Raise (3 × 12-15, 5 kg) and Shrug; day 2 Lat Pulldown;
 * day 3 Leg Press and Plank; day 4 Seated Chest Press; day 5 a treadmill walk.
 */

afterEach(() => {
  teardownApp();
  jest.useRealTimers();
});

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
  expect(screen.queryByText(/build|normal/i)).toBeNull();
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

it("inks the day's title, tile and Resume button in the day's colour, and plain ink for any other day", async () => {
  await seed();
  await renderApp();
  await screen.findByRole('header', { name: 'Week 3' });

  const colourOf = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as object) as Record<string, string>;
  /** The tile is the nearest ancestor of the day number that draws a ring. */
  const tileRing = (n: number) => {
    let el = within(tab(n)).getByText(String(n)).parent;
    while (el && !colourOf(el).boxShadow) el = el.parent;
    return colourOf(el!).boxShadow;
  };

  // Day 1 is shoulders: no push/pull/legs, so plain ink. Day 4 chest is push, day 2 back is pull, day 3 legs.
  const days = [
    { n: 1, tint: 'neutral' },
    { n: 4, tint: 'push' },
    { n: 2, tint: 'pull' },
    { n: 3, tint: 'legs' },
  ] as const;
  for (const { n, tint } of days) {
    await fireEvent.press(tab(n));
    const ink = paint('action', 'light', tint);
    expect(colourOf(dayHeader()).color).toBe(ink);
    expect(colourOf(resume()!).backgroundColor).toBe(ink);
    expect(tileRing(n)).toContain(ink);
  }
  expect(paint('action', 'light', 'push')).not.toBe(paint('action', 'light', 'pull'));
});

it('names a lighter week beside its number', async () => {
  await seed();
  await AsyncStorage.setItem('workouter:plan:3', JSON.stringify({ ...validPlanJson, phase: 'ease' }));
  await renderApp();

  expect(await screen.findByRole('header', { name: 'Week 3' })).toBeOnTheScreen();
  expect(screen.getByText('lighter')).toBeOnTheScreen();
  expect(screen.queryByText('ease')).toBeNull();
});

it('Resume names the exercise on the left and its set on the right', async () => {
  await seed();
  await renderApp();
  const button = await screen.findByRole('button', { name: 'Resume Lateral Raise, set 1' });
  expect(within(button).getByText('Lateral Raise')).toBeOnTheScreen();
  expect(within(button).getByText('set 1 ›')).toBeOnTheScreen();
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

it('Export sends the person to the exercise missing How it felt', async () => {
  await seed({ [exerciseKey(1, 1)]: { sets: [set(20, 12)], notes: '' } });
  await renderApp();
  await screen.findByRole('header', { name: 'Week 3' });

  await openExport();
  expect(screen.getByText('Rate how it felt first')).toBeOnTheScreen();
  expect(screen.getByText(/1 exercise has sets logged but no difficulty rating: Shrug\./)).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Take me there' }));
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
  await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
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

it("shows the server's unplanned days, and says when a completed day's sets couldn't be sent", async () => {
  jest.useFakeTimers();
  await AsyncStorage.clear();
  await AsyncStorage.setItem('workouter:completed', JSON.stringify(['6:2']));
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

/* --------------------------------------------------- completing a day */

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const complete = () => screen.queryByRole('button', { name: /^Complete Day/ });
const endHere = () => screen.queryByRole('button', { name: /^End Day \d+ here/ });

describe("on a week the server doesn't list", () => {
  it('shows neither button until a set is logged, then End Day while exercises are left', async () => {
    await seed();
    await renderApp();
    await screen.findByRole('header', { name: 'Week 3' });
    expect(complete()).toBeNull();
    expect(endHere()).toBeNull();

    await fireEvent.press(await screen.findByRole('button', { name: 'Resume Lateral Raise, set 1' }));
    await fireEvent.press(screen.getByRole('button', { name: /^Log set 1/ }));
    await back();

    expect(endHere()).toHaveAccessibleName('End Day 1 here');
    expect(complete()).toBeNull();
    expect(resume()).toBeOnTheScreen();
  });

  it('shows Complete Day, in place of Resume, once every exercise is done', async () => {
    await seed({
      [exerciseKey(1, 0)]: { sets: three, difficulty: 'hard', notes: '' },
      [exerciseKey(1, 1)]: { sets: [set(20, 12)], outcome: 'incomplete', difficulty: 'hard', notes: '' },
    });
    await renderApp();

    // Day 1 is done, so the week opens on day 2.
    await fireEvent.press(await screen.findByRole('tab', { name: /^Day 1,/ }));
    expect(await screen.findByRole('button', { name: 'Complete Day 1' })).toBeOnTheScreen();
    expect(resume()).toBeNull();
    expect(endHere()).toBeNull();
    // Day 2 has no sets: neither button there.
    await fireEvent.press(tab(2));
    expect(complete()).toBeNull();
    expect(endHere()).toBeNull();
  });

  it('completes the day on the phone and sends nothing', async () => {
    await seed({
      [exerciseKey(1, 0)]: { sets: three, difficulty: 'hard', notes: '' },
      [exerciseKey(1, 1)]: { sets: [set(20, 12)], outcome: 'incomplete', difficulty: 'hard', notes: '' },
    });
    await renderApp();

    await fireEvent.press(await screen.findByRole('tab', { name: /^Day 1,/ }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Complete Day 1' }));
    expect(complete()).toBeNull();
    expect(screen.queryByText(/^Sending Day/)).toBeNull();
    await waitFor(async () => expect(JSON.parse((await AsyncStorage.getItem('workouter:completed')) as string)).toEqual(['3:1']));
  });

  it('ends the day early: names what is skipped and what is kept, and asks nothing of the rest', async () => {
    await seed({ [exerciseKey(1, 0)]: { sets: [set(5, 15), set(5, 15)], notes: '' } });
    await renderApp();

    await fireEvent.press(await screen.findByRole('button', { name: 'End Day 1 here' }));
    expect(screen.getByText('End Day 1 here?')).toBeOnTheScreen();
    expect(
      screen.getByText(
        "Shrug will be marked skipped. Lateral Raise keeps its 2 sets as couldn't finish. How it felt is missing on Lateral Raise. The next plan is built from it.",
      ),
    ).toBeOnTheScreen();

    // Keep going closes it and changes nothing.
    await press('Keep going');
    expect(screen.queryByText('End Day 1 here?')).toBeNull();
    expect(screen.getByText('0 of 2 done')).toBeOnTheScreen();
    expect(endHere()).toBeOnTheScreen();
    expect(JSON.parse((await AsyncStorage.getItem('workouter:completed')) as string)).toEqual([]);

    await fireEvent.press(screen.getByRole('button', { name: 'End Day 1 here' }));
    await press('End day and send');
    expect(screen.queryByText('End Day 1 here?')).toBeNull();
    expect(endHere()).toBeNull();
    expect(screen.getByText('done')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Shrug, 0 of 3 sets, done' })).toBeOnTheScreen();
  });
});

describe('on the server week', () => {
  const pull3: DayPlan = {
    day: 2,
    label: 'Pull',
    source: 'generated',
    exercises: [
      { slotId: 's1', patternId: 'lat_pulldown', targetSets: 3, targetReps: '10-12', targetWeightKg: 30, restSeconds: 90 },
      { slotId: 's2', patternId: 'face_pull', targetSets: 3, targetReps: '12-15', targetWeightKg: 15, restSeconds: 60 },
      { slotId: 's3', patternId: 'hammer_curl', targetSets: 3, targetReps: '10-12', targetWeightKg: 10, restSeconds: 60 },
    ],
  };
  const ok = { etag: '"1"', stored: { stored: true, week: 6, day: 2, changed: true } };
  const day2 = (exercises: Record<string, unknown>) =>
    AsyncStorage.setItem('workouter:draft:6', JSON.stringify({ week: 6, generalNotes: '', exercises }));
  const lat = (n: number, rest: object = {}) => ({ sets: Array.from({ length: n }, () => set(30, 12)), notes: '', ...rest });
  const sent = (put: jest.Mock, n = 0) => (put.mock.calls[n] as unknown as [number, number, DayLog])[2];

  async function open(exercises: Record<string, unknown>, putDayLog: jest.Mock, unsent: Record<string, number> = {}) {
    await AsyncStorage.clear();
    await AsyncStorage.setItem('workouter:unsent', JSON.stringify(unsent));
    await day2(exercises);
    await renderApp({ ...server(putDayLog), dayPlan: async () => pull3 } as unknown as Client);
    await screen.findByRole('header', { name: 'Week 6' });
    await screen.findByRole('button', { name: /^Lat Pulldown/ });
  }

  it('sends a day in progress to no one, however long it waits', async () => {
    jest.useFakeTimers();
    const putDayLog = jest.fn(async () => ok);
    await open({ '2:0': lat(2) }, putDayLog, { '6:2': 2 });

    await advance(60_000);
    expect(putDayLog).not.toHaveBeenCalled();
    expect(screen.queryByText(/sets are saved on this phone/)).toBeNull();
  });

  it('Complete Day sends once, at once, with the screen locked until it is sent', async () => {
    let release: (v: unknown) => void = () => {};
    const putDayLog = jest.fn(() => new Promise((res) => (release = res)));
    await open({ '2:0': lat(3, { difficulty: 'hard' }), '2:1': lat(3, { difficulty: 'easy' }), '2:2': lat(3, { difficulty: 'easy' }) }, putDayLog);

    const button = await screen.findByRole('button', { name: 'Complete Day 2' });
    expect(resume()).toBeNull();
    await act(async () => {
      fireEvent.press(button);
      fireEvent.press(button);
    });

    await waitFor(() => expect(putDayLog).toHaveBeenCalledTimes(1), { timeout: 1000 });
    expect(await screen.findByText('Sending Day 2…')).toBeOnTheScreen();
    expect(complete()).toBeNull();

    await act(async () => release(ok));
    await waitFor(() => expect(screen.queryByText('Sending Day 2…')).toBeNull());
    expect(putDayLog).toHaveBeenCalledTimes(1);
    expect(screen.getByText('done')).toBeOnTheScreen();
    expect(screen.queryByText(/Couldn't send/)).toBeNull();
    expect(complete()).toBeNull();
    expect(sent(putDayLog).entries.map((e) => [e.slotId, e.outcome])).toEqual([['s1', 'completed'], ['s2', 'completed'], ['s3', 'completed']]);
  });

  it('a send still retrying when the lock ends says it is sending', async () => {
    jest.useFakeTimers();
    const putDayLog = jest.fn(() => new Promise(() => {}));
    await open({ '2:0': lat(3, { difficulty: 'hard' }), '2:1': lat(3, { difficulty: 'easy' }), '2:2': lat(3, { difficulty: 'easy' }) }, putDayLog);
    await act(async () => fireEvent.press(await screen.findByRole('button', { name: 'Complete Day 2' })));
    expect(await screen.findByText('Sending Day 2…')).toBeOnTheScreen();
    expect(screen.queryByText("Sending Day 2's sets…")).toBeNull();

    await act(async () => jest.advanceTimersByTimeAsync(20_100));
    expect(screen.queryByText('Sending Day 2…')).toBeNull();
    expect(screen.getByText("Sending Day 2's sets…")).toBeOnTheScreen();
  });

  it('End day and send marks what is left skipped or couldn\'t finish, and sends it', async () => {
    const putDayLog = jest.fn(async () => ok);
    await open({ '2:0': lat(2, { difficulty: 'hard' }) }, putDayLog);

    await fireEvent.press(await screen.findByRole('button', { name: 'End Day 2 here' }));
    expect(
      screen.getByText("Face Pull and Hammer Curl will be marked skipped. Lat Pulldown keeps its 2 sets as couldn't finish."),
    ).toBeOnTheScreen();

    await press('Keep going');
    expect(putDayLog).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'End Day 2 here' }));
    await press('End day and send');
    await waitFor(() => expect(putDayLog).toHaveBeenCalledTimes(1), { timeout: 1000 });
    expect(sent(putDayLog).entries.map((e) => [e.slotId, e.outcome, e.sets.length])).toEqual([
      ['s1', 'incomplete', 2],
      ['s2', 'skipped', 0],
      ['s3', 'skipped', 0],
    ]);
    await waitFor(() => expect(screen.queryByText('Sending Day 2…')).toBeNull());
    expect(screen.getByText('done')).toBeOnTheScreen();
    expect(endHere()).toBeNull();
  });

  it('after Complete, an edit on Logging is sent after the pause', async () => {
    jest.useFakeTimers();
    const putDayLog = jest.fn(async () => ok);
    await open({ '2:0': lat(3, { difficulty: 'hard' }), '2:1': lat(3, { difficulty: 'easy' }), '2:2': lat(3) }, putDayLog);

    await fireEvent.press(await screen.findByRole('button', { name: 'Complete Day 2' }));
    await waitFor(() => expect(putDayLog).toHaveBeenCalledTimes(1), { timeout: 1000 });
    await waitFor(() => expect(screen.queryByText('Sending Day 2…')).toBeNull());

    await fireEvent.press(screen.getByRole('button', { name: /^Hammer Curl/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'It felt Moderate' }));
    await advance(1_250);
    expect(putDayLog).toHaveBeenCalledTimes(1);
    await advance(500);
    expect(putDayLog).toHaveBeenCalledTimes(2);
    expect(sent(putDayLog, 1).entries[2]).toMatchObject({ slotId: 's3', difficulty: 'moderate' });
  });

  it('Send now leaves a day in progress: End Day stays, and a later edit is not sent', async () => {
    jest.useFakeTimers();
    const putDayLog = jest.fn(async () => ok);
    await open({ '2:0': lat(3) }, putDayLog, { '6:2': 1 });

    await act(async () => retrySends(true));
    await waitFor(() => expect(putDayLog).toHaveBeenCalledTimes(1), { timeout: 1000 });
    expect(await screen.findByRole('button', { name: 'End Day 2 here' })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: /^Lat Pulldown/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'It felt Moderate' }));
    await advance(60_000);
    expect(putDayLog).toHaveBeenCalledTimes(1);
    await back();
    expect(endHere()).toBeOnTheScreen();
  });

  it('a send that fails unlocks the screen, says so, and Retry sends it again', async () => {
    const putDayLog = jest
      .fn()
      .mockRejectedValueOnce(new ApiError(400, 'bad_request', 'no'))
      .mockResolvedValue(ok);
    await open({ '2:0': lat(3, { difficulty: 'hard' }), '2:1': lat(3, { difficulty: 'easy' }), '2:2': lat(3, { difficulty: 'easy' }) }, putDayLog);

    await fireEvent.press(await screen.findByRole('button', { name: 'Complete Day 2' }));

    expect(await screen.findByText("Couldn't send Day 2's sets. Trying again on its own.")).toBeOnTheScreen();
    expect(screen.queryByText('Sending Day 2…')).toBeNull();
    expect(complete()).toBeNull();
    expect(putDayLog).toHaveBeenCalledTimes(1);

    await press('Retry');
    await waitFor(() => expect(putDayLog).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByText(/Couldn't send/)).toBeNull());
    expect(screen.getByText('done')).toBeOnTheScreen();
  });
});
