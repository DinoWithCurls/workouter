import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Client } from '@/api/client';
import type { DayLog, DayPlan } from '@/api/schema';
import { validPlanJson } from '@/schema/__fixtures__/plan';
import { appNavigation, finishTransition, renderApp, teardownApp } from '@/test-app';
import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';

/**
 * Off-plan and swap, end to end: the real app with the network faked. Week 3 (one
 * the server doesn't list): day 1 is Lateral Raise and Shrug, day 2 Lat Pulldown.
 */

afterEach(() => {
  teardownApp();
  jest.useRealTimers();
});

async function seed() {
  await AsyncStorage.clear();
  await AsyncStorage.multiSet([
    ['workouter:plan:3', JSON.stringify(validPlanJson)],
    ['workouter:weeks', JSON.stringify([3])],
    ['workouter:currentWeek', '3'],
  ]);
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const header = (name: string) => screen.getByRole('header', { name });
const logButton = () => button(/^(Log set \d|Log extra set)/);
const wheel = (label: 'Weight' | 'Reps') => screen.getByRole('adjustable', { name: label });
const turn = (label: 'Weight' | 'Reps', actionName: 'increment' | 'decrement') =>
  fireEvent(wheel(label), 'accessibilityAction', { nativeEvent: { actionName } });
const search = (text: string) => fireEvent.changeText(screen.getByLabelText('Search movements'), text);
/** How many movement diagrams an element holds: each is one SVG canvas. */
const diagramsIn = (el: ReturnType<typeof screen.getByRole>) =>
  el.queryAll((n) => typeof n.type === 'string' && n.type.startsWith('RNSVGSvgView')).length;
const stored = async () => JSON.parse((await AsyncStorage.getItem('workouter:draft:3')) ?? '{}');

it('picks one muscle at a time: All lets go when another is picked', async () => {
  await seed();
  await renderApp();
  await fireEvent.press(await screen.findByRole('tab', { name: /^Day 2,/ }));
  await fireEvent.press(button('+ Add off-plan'));
  await fireEvent.press(screen.getByRole('radio', { name: 'Arms' }));
  const picked = screen.getAllByRole('radio').filter((r) => r.props.accessibilityState.checked);
  expect(picked).toHaveLength(1);
  expect(screen.getByRole('radio', { name: 'All' })).not.toBeChecked();
});

it("doesn't list a movement the day already has", async () => {
  await seed();
  await renderApp();
  await fireEvent.press(await screen.findByRole('tab', { name: /^Day 2,/ }));
  await fireEvent.press(button('+ Add off-plan'));
  // Day 2 plans Lat Pulldown; the rest of the back is still offered.
  expect(button(/^Bicep Curl, Arms/)).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: /^Lat Pulldown,/ })).toBeNull();
});

it('adds an exercise from Week, logs it, and Week shows it as off-plan', async () => {
  await seed();
  await renderApp();
  await fireEvent.press(await screen.findByRole('tab', { name: /^Day 2,/ }));
  await fireEvent.press(button('+ Add off-plan'));
  // The rows are there, and can be picked, while the page slides in; their diagrams
  // are drawn once it has.
  expect(header('Add off-plan · Day 2')).toBeOnTheScreen();
  expect(diagramsIn(button(/^Bicep Curl, Arms/))).toBe(0);
  await finishTransition();
  expect(diagramsIn(button(/^Bicep Curl, Arms/))).toBe(1);

  expect(
    screen.getByText('Something extra, or a machine was busy. It’s marked off-plan everywhere, so it’s never mistaken for the coach’s plan.'),
  ).toBeOnTheScreen();
  // No server list for this week: the library's pull movements, and it says so.
  expect(
    screen.getByText("Showing every movement for a pull day. Without the server, the coach's limits aren't checked here."),
  ).toBeOnTheScreen();
  expect(screen.getAllByRole('radio').map((r) => r.props.accessibilityState.checked)).toEqual([true, false, false, false, false, false]);

  await fireEvent.press(screen.getByRole('radio', { name: 'Arms' }));
  expect(screen.getByRole('radio', { name: 'Arms' })).toBeChecked();
  expect(screen.queryByRole('button', { name: /^Face Pull,/ })).toBeNull();
  expect(button(/^Bicep Curl, Arms/)).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('radio', { name: 'All' }));
  await search('zzz');
  expect(screen.getByText('Nothing here matches “zzz”.')).toBeOnTheScreen();
  await search('FACE');
  expect(screen.queryByRole('button', { name: /^Bicep Curl,/ })).toBeNull();
  await fireEvent.press(button(/^Face Pull, Shoulders/));

  // Logging on it, at the end of the day, with no target and nothing to start from.
  expect(header('Face Pull')).toBeOnTheScreen();
  expect(appNavigation.getCurrentRoute()?.params).toEqual({ day: 2, exerciseIndex: 1 });
  expect(screen.getByText('Off-plan')).toBeOnTheScreen();
  expect(screen.getByText('none')).toBeOnTheScreen();
  expect(screen.getByText('2 / 2')).toBeOnTheScreen();
  expect(wheel('Weight')).toHaveAccessibilityValue({ text: '— kg' });
  expect(logButton()).toBeDisabled();
  expect(button('Remove from today')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Machine busy? Swap' })).toBeNull();

  await turn('Weight', 'increment');
  expect(wheel('Weight')).toHaveAccessibilityValue({ text: '5 kg' });
  expect(logButton()).toHaveAccessibleName('Log set 1, 5 × 10');
  await fireEvent.press(logButton());
  // Every set is a set: no extras, and How it felt isn't asked in the panel.
  expect(logButton()).toHaveAccessibleName('Log set 2, 5 × 10');
  expect(screen.queryByText(/How did it feel\?/)).toBeNull();
  // Logged, it can't be taken off the day.
  expect(screen.queryByRole('button', { name: 'Remove from today' })).toBeNull();

  // Back goes to Week, not to the list.
  await fireEvent.press(button(/^Back to Day 2/));
  expect(header('Week 3')).toBeOnTheScreen();
  expect(button('Face Pull, off-plan, 1 set, done')).toBeOnTheScreen();
  expect(screen.getByText('off-plan · 5×10')).toBeOnTheScreen();
  // Lat Pulldown still to do; Face Pull, done with its one set.
  expect(screen.getByText('1 of 2 done')).toBeOnTheScreen();

  // The add and the set are saved by separate writes, so both are waited for together.
  await waitFor(async () => {
    const { offPlan, exercises } = await stored();
    expect(offPlan).toEqual({ '2': [{ id: 'x1', patternId: 'face_pull', implement: 'pin_stack' }] });
    expect(exercises['2:x1']?.sets).toEqual([{ weightKg: 5, reps: 10 }]);
  });

  // A second one goes after the first, and opens on itself.
  await fireEvent.press(button('+ Add off-plan'));
  await finishTransition();
  await search('bicep');
  await fireEvent.press(button(/^Bicep Curl,/));
  expect(header('Bicep Curl')).toBeOnTheScreen();
  expect(appNavigation.getCurrentRoute()?.params).toEqual({ day: 2, exerciseIndex: 2 });
  expect(screen.getByText('3 / 3')).toBeOnTheScreen();
});

it('swaps a planned exercise from Logging; Week strikes it and the pager steps over it', async () => {
  await seed();
  await renderApp();
  await fireEvent.press(await screen.findByRole('button', { name: 'Shrug, 0 of 3 sets' }));
  await fireEvent.press(button('Machine busy? Swap'));
  await finishTransition();

  expect(header('Swap Shrug')).toBeOnTheScreen();
  expect(screen.getByText('Recorded as “did this instead of Shrug”. It’s marked off-plan everywhere.')).toBeOnTheScreen();
  // What is being swapped out isn't offered as its own replacement.
  await search('shrug');
  expect(screen.getByText('Nothing here matches “shrug”.')).toBeOnTheScreen();
  await search('rear delt');
  await fireEvent.press(button(/^Rear Delt Fly,/));

  expect(header('Rear Delt Fly')).toBeOnTheScreen();
  expect(screen.getByText('Off-plan · instead of Shrug')).toBeOnTheScreen();
  // Lateral Raise, then Rear Delt Fly: Shrug is skipped.
  expect(screen.getByText('2 / 2')).toBeOnTheScreen();
  await fireEvent.press(button('Previous exercise'));
  expect(header('Lateral Raise')).toBeOnTheScreen();
  expect(screen.getByText('1 / 2')).toBeOnTheScreen();
  await fireEvent.press(button('Next exercise'));
  expect(header('Rear Delt Fly')).toBeOnTheScreen();

  // Back from the replacement is Week: the swap list and Shrug's page are gone.
  await fireEvent.press(button(/^Back to Day 1/));
  expect(header('Week 3')).toBeOnTheScreen();
  expect(button('Shrug, swapped for Rear Delt Fly')).toBeOnTheScreen();
  expect(screen.getByText('Shrug')).toHaveStyle({ textDecorationLine: 'line-through' });
  expect(within(button('Lateral Raise, 0 of 3 sets')).getByText('Lateral Raise')).toHaveStyle({ textDecorationLine: 'none' });
  expect(screen.getByText('off-plan · instead of Shrug')).toBeOnTheScreen();
  // Two to do, not three: Shrug no longer counts.
  expect(screen.getByText('2 exercises')).toBeOnTheScreen();

  // The struck row opens what replaced it.
  await fireEvent.press(button('Shrug, swapped for Rear Delt Fly'));
  expect(header('Rear Delt Fly')).toBeOnTheScreen();

  // Taken off the day before any set, the swap goes with it.
  await fireEvent.press(button('Remove from today'));
  expect(header('Week 3')).toBeOnTheScreen();
  expect(button('Shrug, 0 of 3 sets')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: /^Rear Delt Fly/ })).toBeNull();
  await waitFor(async () => expect((await stored()).offPlan).toEqual({}));
});

it('offers no swap once a set of the exercise is in', async () => {
  await seed();
  await renderApp();
  await fireEvent.press(await screen.findByRole('button', { name: 'Lateral Raise, 0 of 3 sets' }));
  expect(button('Machine busy? Swap')).toBeOnTheScreen();
  await fireEvent.press(logButton());
  expect(screen.queryByRole('button', { name: 'Machine busy? Swap' })).toBeNull();
  expect(button('Spot it · cues · video')).toBeOnTheScreen();
});

describe('with the server', () => {
  const plan: DayPlan = {
    day: 2,
    label: 'Pull',
    source: 'generated',
    exercises: [
      { slotId: 's1', patternId: 'lat_pulldown', targetSets: 3, targetReps: '10-12', targetWeightKg: 30, restSeconds: 90 },
      { slotId: 's2', patternId: 'seated_cable_row', targetSets: 3, targetReps: '10-12', targetWeightKg: 25, restSeconds: 90 },
    ],
  };

  function fakeServer() {
    const putDayLog = jest.fn(async () => ({ etag: '"1"', stored: { stored: true, week: 6, day: 2, changed: true } }));
    const movements = jest.fn(async () => ({
      day: 2,
      type: 'pull',
      movements: [
        { patternId: 'face_pull', implements: ['pin_stack'], last: { weightKg: 15, implement: 'pin_stack', week: 5 } },
        { patternId: 'rear_delt_fly', implements: ['pin_stack'] },
      ],
      leftOut: [{ patternId: 'barbell_bent_over_row', excluded: true }],
    }));
    const client = {
      weeks: async () => ({ weeks: [{ week: 6, plan: 'generated', planDays: 1 }] }),
      week: async () => ({
        week: 6,
        phase: 'build',
        days: [{ day: 2, type: 'pull', label: 'Pull', plan: 'ready', log: 'none', offPlanAllowed: true }],
      }),
      dayPlan: async () => plan,
      dayLog: async () => null,
      putDayLog,
      movements,
    } as unknown as Client;
    return { client, putDayLog, movements };
  }

  it("lists what the coach allows, starts at the last load, and sends the swap with the slot it replaced", async () => {
    jest.useFakeTimers();
    await AsyncStorage.clear();
    // The day was completed before, so what is logged now is sent as it goes.
    await AsyncStorage.setItem('workouter:completed', JSON.stringify(['6:2']));
    const { client, putDayLog, movements } = fakeServer();
    await renderApp(client);

    await fireEvent.press(await screen.findByRole('button', { name: 'Seated Cable Row, 0 of 3 sets' }));
    await fireEvent.press(button('Machine busy? Swap'));
  await finishTransition();
    expect(await screen.findByRole('button', { name: 'Face Pull, Shoulders, 15 kg, last, week 5' })).toBeOnTheScreen();
    expect(button('Rear Delt Fly, Shoulders, never done, starts blank')).toBeOnTheScreen();
    expect(screen.getByText('Showing what the coach allows on a pull day. Bent-Over Row is never planned.')).toBeOnTheScreen();
    expect(movements).toHaveBeenCalledWith(6, 2);

    await fireEvent.press(button(/^Face Pull,/));
    expect(wheel('Weight')).toHaveAccessibilityValue({ text: '15 kg' });
    await fireEvent.press(logButton());

    await waitFor(() => expect(putDayLog).toHaveBeenCalled(), { timeout: 3000 });
    const sent = (putDayLog.mock.calls.at(-1) as unknown as [number, number, DayLog])[2];
    expect(sent.entries).toEqual([
      {
        slotId: null,
        insteadOf: 's2',
        patternId: 'face_pull',
        implement: 'pin_stack',
        sets: [{ weightKg: 15, reps: 10 }],
        outcome: 'completed',
        performedOrder: 1,
      },
    ]);
  });
});
