import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';

import type { Client } from '@/api/client';
import type { DayLog, DayPlan } from '@/api/schema';
import { validPlanJson } from '@/schema/__fixtures__/plan';
import { readStoredDraft } from '@/store/store';
import { appNavigation, emptyServer, renderApp, teardownApp } from '@/test/app';
import { advance } from '@/test/render';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';

/**
 * The upgrade from GymTracker, the app this one installs over: same package, same
 * storage keys. The phone starts on what GymTracker left, which is a week in progress
 * and nothing else (no `unsent`, no `completed`).
 *
 * The draft below is what GymTracker's own store wrote for week 3 after these taps:
 * - day 1: Lateral Raise, three sets, felt moderate, marked completed;
 *   Shrug on the barbell, two sets, "couldn't complete", with a note;
 * - day 2: Lat Pulldown, two sets, felt hard, not marked completed;
 * - day 3: Leg Press marked completed with no sets; Plank completed and un-completed.
 * The week has a bodyweight and a general note.
 */

const gymTrackerDraft = {
  week: 3,
  generalNotes: 'Slept badly on Tuesday.',
  exercises: {
    '1:0': {
      sets: [{ weightKg: 5, reps: 15 }, { weightKg: 5, reps: 14 }, { weightKg: 5, reps: 12 }],
      completed: true,
      notes: '',
      firstLoggedAt: 1791961260000,
      difficulty: 'moderate',
    },
    '1:1': {
      sets: [{ weightKg: 20, reps: 12 }, { weightKg: 20, reps: 8 }],
      completed: false,
      notes: 'Grip gave out.',
      implement: 'barbell',
      firstLoggedAt: 1791961620000,
      difficulty: "couldn't complete",
    },
    '2:0': {
      sets: [{ weightKg: 35, reps: 12 }, { weightKg: 35, reps: 10 }],
      completed: false,
      notes: '',
      firstLoggedAt: 1791961860000,
      difficulty: 'hard',
    },
    '3:0': { sets: [], completed: true, notes: '' },
    '3:1': { sets: [], completed: false, notes: '' },
  },
  bodyweightKg: 74.5,
};

/** The same week in this app's shape: each `completed` and "couldn't complete" is an outcome. */
const carried = {
  week: 3,
  generalNotes: 'Slept badly on Tuesday.',
  bodyweightKg: 74.5,
  exercises: {
    '1:0': { ...gymTrackerDraft.exercises['1:0'], completed: undefined, outcome: 'completed' },
    '1:1': {
      sets: [{ weightKg: 20, reps: 12 }, { weightKg: 20, reps: 8 }],
      notes: 'Grip gave out.',
      implement: 'barbell',
      firstLoggedAt: 1791961620000,
      outcome: 'incomplete',
    },
    '2:0': { ...gymTrackerDraft.exercises['2:0'], completed: undefined },
    '3:0': { sets: [], notes: '', outcome: 'completed' },
    '3:1': { sets: [], notes: '' },
  },
};
const asStored = (d: typeof carried) => JSON.parse(JSON.stringify(d));

beforeEach(async () => {
  await AsyncStorage.clear();
  await AsyncStorage.multiSet([
    ['workouter:plan:3', JSON.stringify(validPlanJson)],
    ['workouter:currentWeek', '3'],
    ['workouter:weeks', '[3]'],
    ['workouter:draft:3', JSON.stringify(gymTrackerDraft)],
  ]);
});

afterEach(() => {
  teardownApp();
  jest.useRealTimers();
});

const stored = async (week = 3) => JSON.parse((await AsyncStorage.getItem(`workouter:draft:${week}`)) ?? 'null');
const tab = (n: number) => screen.getByRole('tab', { name: new RegExp(`^Day ${n},`) });
const row = (name: RegExp) => screen.getByRole('button', { name });
const bead = (label: string) => screen.getByLabelText(new RegExp(`^${label}, `));
const OPTIONS = { 'How it felt': ['Easy', 'Moderate', 'Hard'], Outcome: ['Completed', 'Couldn’t finish', 'Skipped'] };
const checked = (group: keyof typeof OPTIONS) =>
  OPTIONS[group].filter((name) => within(screen.getByLabelText(group)).queryByRole('radio', { name, checked: true }));
const back = () => fireEvent.press(screen.getByRole('button', { name: /^Back to Day/ }));

async function openSettings() {
  await act(async () => appNavigation.navigate('Tabs', { screen: 'You', params: { screen: 'YouHome' } }));
  await fireEvent.press(screen.getByRole('button', { name: 'Settings' }));
}

describe('GymTracker’s week on this app, before the server has a week', () => {
  it('opens on that week with every set, outcome, feeling and note as GymTracker had them', async () => {
    await renderApp();

    expect(await screen.findByRole('header', { name: 'Week 3' })).toBeOnTheScreen();
    expect(tab(1)).toHaveAccessibleName('Day 1, Shoulders, done');
    expect(tab(2)).toHaveAccessibleName('Day 2, Pull, started');
    expect(tab(2)).toBeSelected();
    expect(row(/^Lat Pulldown/)).toHaveAccessibleName('Lat Pulldown, 2 of 3 sets');

    await fireEvent.press(row(/^Lat Pulldown/));
    expect(bead('Set 1')).toHaveAccessibleName('Set 1, 35×12');
    expect(bead('Set 2')).toHaveAccessibleName('Set 2, 35×10');
    expect(checked('How it felt')).toEqual(['Hard']);
    expect(checked('Outcome')).toEqual([]);
    await back();

    await fireEvent.press(tab(1));
    expect(row(/^Lateral Raise/)).toHaveAccessibleName('Lateral Raise, 3 of 3 sets, done');
    expect(row(/^Shrug/)).toHaveAccessibleName('Shrug, 2 of 3 sets, done');

    await fireEvent.press(row(/^Lateral Raise/));
    expect(['Set 1', 'Set 2', 'Set 3'].map((s) => bead(s).props.accessibilityLabel)).toEqual([
      'Set 1, 5×15',
      'Set 2, 5×14',
      'Set 3, 5×12',
    ]);
    expect(checked('How it felt')).toEqual(['Moderate']);
    expect(checked('Outcome')).toEqual(['Completed']);
    await back();

    await fireEvent.press(row(/^Shrug/));
    expect(bead('Set 1')).toHaveAccessibleName('Set 1, 20×12');
    expect(bead('Set 2')).toHaveAccessibleName('Set 2, 20×8');
    expect(checked('How it felt')).toEqual([]);
    expect(checked('Outcome')).toEqual(['Couldn’t finish']);
    expect(screen.getByLabelText('Note')).toHaveDisplayValue('Grip gave out.');
    expect(screen.getByRole('button', { name: /^Barbell/ })).toBeOnTheScreen();
    await back();

    await fireEvent.press(tab(3));
    expect(tab(3)).toHaveAccessibleName('Day 3, Legs, started');
    expect(row(/^Leg Press/)).toHaveAccessibleName('Leg Press, 0 of 3 sets, done');
    expect(row(/^Plank/)).toHaveAccessibleName('Plank, 0 of 3 sets');

    // Saved back in this app's shape, with nothing dropped and nothing added.
    await waitFor(async () => expect(await stored()).toEqual(asStored(carried)));
  });

  it('Export asks how Shrug felt, which GymTracker did not, then copies the week with its note and bodyweight', async () => {
    const copy = jest.spyOn(Clipboard, 'setStringAsync').mockResolvedValue(true);
    await renderApp();
    await screen.findByRole('header', { name: 'Week 3' });

    // "Couldn't complete" was GymTracker's feeling; here it is an outcome, so Shrug has none.
    await openSettings();
    await fireEvent.press(screen.getByRole('button', { name: /^Export this week's log/ }));
    expect(screen.getByText(/1 exercise has sets logged but no difficulty rating: Shrug\./)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Take me there' }));
    expect(screen.getByRole('header', { name: 'Shrug' })).toBeOnTheScreen();
    await fireEvent.press(within(screen.getByLabelText('How it felt')).getByRole('radio', { name: 'Hard' }));

    await openSettings();
    await fireEvent.press(screen.getByRole('button', { name: /^Export this week's log/ }));
    await fireEvent.press(screen.getByRole('button', { name: /^Copy JSON/ }));
    await screen.findByText('Copied');

    const log = JSON.parse(copy.mock.calls[0][0]);
    expect(log).toMatchObject({ week: 3, bodyweightKg: 74.5, generalNotes: 'Slept badly on Tuesday.' });
    expect(
      log.days.map((d: { dayNumber: number; exercises: Record<string, unknown>[] }) => [
        d.dayNumber,
        d.exercises.map((e) => [e.patternId, (e.setsLogged as unknown[]).length, e.completed, e.difficulty ?? null]),
      ]),
    ).toEqual([
      [1, [['lateral_raise', 3, true, 'moderate'], ['shrug', 2, false, 'hard']]],
      [2, [['lat_pulldown', 2, false, 'hard']]],
      [3, [['leg_press', 0, true, null]]],
    ]);
    copy.mockRestore();
  });
});

/* ------------------------------------------------------- then the server */

const ok = { etag: '"1"', stored: { stored: true, week: 3, day: 1, changed: true } };
/** GymTracker's plan for a day, as the server would give it. */
const dayPlanOf = (day: number): DayPlan => {
  const d = validPlanJson.days.find((p) => p.dayNumber === day)!;
  return { day, label: d.label, source: 'generated', exercises: d.exercises.map((e, i) => ({ ...e, slotId: `d${day}s${i}` })) };
};

/** The server with `week` planned: the days in `ready` have a plan, the rest are being planned. */
function server(week: number, ready: number[], putDayLog: jest.Mock) {
  return {
    ...emptyServer,
    weeks: async () => ({ weeks: [{ week, plan: 'generated', planDays: ready.length }] }),
    week: async () => ({
      week,
      phase: 'build',
      days: validPlanJson.days.map((d) => ({
        day: d.dayNumber,
        type: 'push',
        label: d.label,
        plan: ready.includes(d.dayNumber) ? 'ready' : 'planning',
        log: 'none',
        offPlanAllowed: true,
      })),
    }),
    dayPlan: async (_: number, day: number) => dayPlanOf(day),
    dayLog: async () => null,
    putDayLog,
  } as unknown as Client;
}
const sent = (put: jest.Mock) =>
  put.mock.calls.map((c) => [c[1], (c[2] as DayLog).entries.map((e) => [e.patternId, e.sets.length, e.outcome, e.difficulty ?? null])]);

describe('GymTracker’s week, once the server has a planned week', () => {
  it('the same week, all planned: the log stays where it was, and nothing of it is sent on its own', async () => {
    jest.useFakeTimers();
    const putDayLog = jest.fn(async () => ok);
    await renderApp(server(3, [1, 2, 3, 4, 5], putDayLog));
    await screen.findByRole('header', { name: 'Week 3' });
    await waitFor(async () => expect((await AsyncStorage.getItem('workouter:plan:3')) ?? '').toContain('"type":"push"'));

    await advance(120_000);
    expect(putDayLog).not.toHaveBeenCalled();
    expect(await stored()).toEqual(asStored(carried));

    // Settings says so too, and offers no Send now: nothing counts as waiting.
    await openSettings();
    expect(screen.getByText('Everything is sent.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Send now' })).toBeNull();
  });

  it('the same week: Complete Day sends a carried day with its sets and outcomes', async () => {
    const putDayLog = jest.fn(async () => ok);
    await renderApp(server(3, [1, 2, 3, 4, 5], putDayLog));
    await screen.findByRole('header', { name: 'Week 3' });
    await waitFor(async () => expect((await AsyncStorage.getItem('workouter:plan:3')) ?? '').toContain('"type":"push"'));
    await fireEvent.press(tab(1));

    await fireEvent.press(await screen.findByRole('button', { name: 'Complete Day 1' }));
    await waitFor(() => expect(putDayLog).toHaveBeenCalledTimes(1));
    expect(sent(putDayLog)).toEqual([[1, [['lateral_raise', 3, 'completed', 'moderate'], ['shrug', 2, 'incomplete', null]]]]);
  });

  it('the same week, part planned: a day not planned yet loses its carried sets from view, and they never go', async () => {
    jest.useFakeTimers();
    const putDayLog = jest.fn(async () => ok);
    await renderApp(server(3, [2], putDayLog));
    await screen.findByRole('header', { name: 'Week 3' });
    await waitFor(async () => expect((await stored()).offPlan).toBeDefined());

    // Day 1's two lifts and day 3's Leg Press are filed as off-plan work on days the
    // phone's plan no longer has, so no screen shows them.
    const draft = await stored();
    expect(draft.offPlan).toEqual({
      '1': [
        { id: 'x1', patternId: 'lateral_raise', startWeightKg: 5 },
        { id: 'x2', patternId: 'shrug', implement: 'barbell', startWeightKg: 20 },
      ],
      '3': [{ id: 'x3', patternId: 'leg_press' }],
    });
    expect(draft.exercises['1:x2']).toEqual(asStored(carried).exercises['1:1']);
    await fireEvent.press(tab(1));
    expect(tab(1)).toHaveAccessibleName('Day 1, Push, planning');
    expect(screen.queryByRole('button', { name: /^Lateral Raise/ })).toBeNull();

    await advance(120_000);
    expect(putDayLog).not.toHaveBeenCalled();
  });

  // The server's newest planned week can be older than GymTracker's, or newer.
  it.each([2, 4])('a different week (%i): the carried week is left on the phone, out of sight, and never sent', async (week) => {
    jest.useFakeTimers();
    const putDayLog = jest.fn(async () => ok);
    await renderApp(server(week, [1, 2, 3, 4, 5], putDayLog));
    expect(await screen.findByRole('header', { name: `Week ${week}` })).toBeOnTheScreen();
    await fireEvent.press(tab(2));
    expect(row(/^Lat Pulldown/)).toHaveAccessibleName('Lat Pulldown, 0 of 3 sets');

    await advance(120_000);
    expect(putDayLog).not.toHaveBeenCalled();
    expect(await readStoredDraft(3)).toEqual(asStored(carried));
    expect(await AsyncStorage.getItem('workouter:currentWeek')).toBe(String(week));
  });
});
