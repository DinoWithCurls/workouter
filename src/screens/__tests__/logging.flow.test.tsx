import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, Dimensions, Linking } from 'react-native';

import { getPattern } from '@/data';
import { validPlanJson } from '@/schema/__fixtures__/plan';
import { appNavigation, renderApp, teardownApp } from '@/test-app';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';

/**
 * Logging, end to end: the real app with a week on the phone and the network faked.
 * Week 3's day 1 opens on Lateral Raise, 3 × 12-15 at 5 kg on dumbbells, 60 s rest.
 */

afterEach(teardownApp);

beforeEach(async () => {
  await AsyncStorage.clear();
  await AsyncStorage.multiSet([
    ['workouter:plan:3', JSON.stringify(validPlanJson)],
    ['workouter:weeks', JSON.stringify([3])],
    ['workouter:currentWeek', '3'],
  ]);
});

const stored = async () => {
  const raw = await AsyncStorage.getItem('workouter:draft:3');
  return raw ? JSON.parse(raw).exercises['1:0'] : undefined;
};

const logButton = () => screen.getByRole('button', { name: /^(Log set \d|Log extra set|Update set \d)/ });
const bead = (label: string) => screen.getByLabelText(new RegExp(`^${label}, `));
const wheel = (label: 'Weight' | 'Reps') => screen.getByRole('adjustable', { name: label });
const turn = (label: 'Weight' | 'Reps', actionName: 'increment' | 'decrement') =>
  fireEvent(wheel(label), 'accessibilityAction', { nativeEvent: { actionName } });

async function openLateralRaise() {
  await renderApp();
  await fireEvent.press(await screen.findByRole('button', { name: /^Lateral Raise, 0 of 3 sets/ }));
  expect(screen.getByRole('header', { name: 'Lateral Raise' })).toBeOnTheScreen();
}

it('logs the planned sets in one tap each, asks how it felt, then offers an extra set', async () => {
  await openLateralRaise();
  expect(screen.getByText('Dumbbell · one dumbbell, not the pair')).toBeOnTheScreen();
  expect(logButton()).toHaveAccessibleName('Log set 1, 5 × 15');
  expect(bead('Set 1')).toHaveAccessibleName('Set 1, now');
  expect(bead('Set 3')).toHaveAccessibleName('Set 3, 5×15');

  for (const n of [1, 2, 3]) {
    expect(logButton()).toHaveAccessibleName(`Log set ${n}, 5 × 15`);
    await fireEvent.press(logButton());
  }
  expect(bead('Set 3')).toHaveAccessibleName('Set 3, 5×15');
  expect(screen.getByText('All 3 sets logged. How did it feel?')).toBeOnTheScreen();
  expect(screen.getByLabelText(/^Rest 0:0\d of 1:00$/)).toBeOnTheScreen();
  expect(logButton()).toHaveAccessibleName('Log extra set, 5 × 15');

  await fireEvent.press(screen.getByRole('button', { name: 'It felt Hard' }));
  expect(screen.queryByText('All 3 sets logged. How did it feel?')).not.toBeOnTheScreen();
  expect(within(screen.getByLabelText('How it felt')).getByRole('radio', { name: 'Hard' })).toBeChecked();

  // A heavier extra set: the changed line says what the plan had.
  await turn('Weight', 'increment');
  expect(wheel('Weight')).toHaveAccessibilityValue({ text: '7.5 kg each' });
  expect(screen.getByText('Plan said 5 kg each · the next sets follow yours')).toBeOnTheScreen();
  await fireEvent.press(logButton());
  expect(bead('Extra 4')).toHaveAccessibleName('Extra 4, 7.5×15');

  await waitFor(async () =>
    expect(await stored()).toMatchObject({
      sets: [
        { weightKg: 5, reps: 15 },
        { weightKg: 5, reps: 15 },
        { weightKg: 5, reps: 15 },
        { weightKg: 7.5, reps: 15 },
      ],
      difficulty: 'hard',
      restStartedAt: expect.any(Number),
    }),
  );
});

it('corrects a logged set, removes one, and the wheels go back to the next set', async () => {
  await openLateralRaise();
  await fireEvent.press(logButton());
  await turn('Reps', 'decrement');
  await fireEvent.press(logButton()); // set 2 at 5 × 14

  await fireEvent.press(bead('Set 1'));
  expect(bead('editing')).toHaveAccessibleName('editing, 5×15');
  expect(logButton()).toHaveAccessibleName('Update set 1, 5 × 15');
  expect(screen.queryByLabelText(/^Rest /)).not.toBeOnTheScreen();
  await turn('Reps', 'decrement');
  await turn('Reps', 'decrement');
  await fireEvent.press(logButton());
  expect(bead('Set 1')).toHaveAccessibleName('Set 1, 5×13');
  expect(logButton()).toHaveAccessibleName('Log set 3, 5 × 14');

  await fireEvent.press(bead('Set 2'));
  await fireEvent.press(screen.getByRole('button', { name: 'Remove set 2' }));
  expect(bead('Set 2')).toHaveAccessibleName('Set 2, now');
  expect(logButton()).toHaveAccessibleName('Log set 2, 5 × 13');

  await fireEvent.press(bead('Set 1'));
  await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
  expect(logButton()).toHaveAccessibleName('Log set 2, 5 × 13');

  await waitFor(async () => expect((await stored()).sets).toEqual([{ weightKg: 5, reps: 13 }]));
});

it('switches equipment, re-snapping the weight, and keeps the plan in view', async () => {
  await openLateralRaise();
  await fireEvent.press(screen.getByRole('button', { name: /Dumbbell · one dumbbell/ }));
  await fireEvent.press(screen.getByRole('radio', { name: /^Weight stack/ }));

  expect(screen.getByText('Weight stack (plan: dumbbell) · the number is where the pin is')).toBeOnTheScreen();
  expect(screen.getByText('On weight stack now · kg')).toBeOnTheScreen();
  expect(wheel('Weight')).toHaveAccessibilityValue({ text: '5 kg' });
  await turn('Weight', 'increment');
  expect(wheel('Weight')).toHaveAccessibilityValue({ text: '10 kg' });
  await waitFor(async () => expect((await stored()).implement).toBe('pin_stack'));
});

it('resets the weight between the assisted and the bodyweight pull-up, back to the plan on return', async () => {
  const day1 = validPlanJson.days[0];
  const pullUp = { ...day1.exercises[0], patternId: 'pull_up', implement: 'assist_stack', targetWeightKg: 30, targetReps: '6-8' };
  const plan = { ...validPlanJson, days: [{ ...day1, exercises: [pullUp, ...day1.exercises.slice(1)] }, ...validPlanJson.days.slice(1)] };
  await AsyncStorage.setItem('workouter:plan:3', JSON.stringify(plan));
  await renderApp();
  await fireEvent.press(await screen.findByRole('button', { name: /^Pull-?[Uu]p, 0 of 3 sets/ }));
  expect(wheel('Weight')).toHaveAccessibilityValue({ text: '30 kg help' });

  await fireEvent.press(screen.getByRole('button', { name: /^Assisted machine/ }));
  await fireEvent.press(screen.getByRole('radio', { name: /^Bodyweight/ }));
  expect(wheel('Weight')).toHaveAccessibilityValue({ text: '0 kg added' });
  // The target is still the plan's help, not weight added.
  expect(screen.getByText('30 kg help')).toBeOnTheScreen();
  expect(screen.queryByText('30 kg added')).not.toBeOnTheScreen();
  await turn('Weight', 'increment');
  expect(wheel('Weight')).toHaveAccessibilityValue({ text: '2.5 kg added' });

  await fireEvent.press(screen.getByRole('button', { name: /^Bodyweight/ }));
  await fireEvent.press(screen.getByRole('radio', { name: /^Assisted machine/ }));
  expect(wheel('Weight')).toHaveAccessibilityValue({ text: '30 kg help' });
  await fireEvent.press(logButton());
  await waitFor(async () => expect((await stored()).sets).toEqual([{ weightKg: 30, reps: 8 }]));
});

/**
 * The app leaves the screen: Android pauses it, and its timers with it, until it comes back
 * or is killed. Fake timers that never advance are that pause.
 */
async function leaveApp() {
  await act(async () => {
    for (const [type, listener] of (AppState.addEventListener as jest.Mock).mock.calls) {
      if (type === 'change') listener('background');
    }
  });
}

describe('leaving the app straight after a change, with timers stopped as Android stops them', () => {
  afterEach(() => jest.useRealTimers());

  it('keeps a note typed just before the phone was locked', async () => {
    await openLateralRaise();
    jest.useFakeTimers();
    await fireEvent.changeText(screen.getByLabelText('Note'), 'grip slipped on the last rep');
    await leaveApp();
    expect((await stored())?.notes).toBe('grip slipped on the last rep');
  });

  it('keeps a set logged just before the phone was locked', async () => {
    await openLateralRaise();
    jest.useFakeTimers();
    await fireEvent.press(logButton());
    await leaveApp();
    expect((await stored())?.sets).toEqual([{ weightKg: 5, reps: 15 }]);
  });
});

it('saves the outcome and a note as you type, and pages to the next exercise', async () => {
  await openLateralRaise();
  await fireEvent.press(
    within(screen.getByLabelText('Outcome')).getByRole('radio', { name: 'Couldn’t finish' }),
  );
  await fireEvent.changeText(screen.getByLabelText('Note'), 'left shoulder pinched');
  await waitFor(async () =>
    expect(await stored()).toMatchObject({ outcome: 'incomplete', notes: 'left shoulder pinched' }),
  );

  await fireEvent.press(screen.getByRole('button', { name: 'Next exercise' }));
  expect(screen.getByRole('header', { name: 'Shrug' })).toBeOnTheScreen();
  expect(screen.getByText('2 / 2')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Next exercise' })).toBeDisabled();
});

it('goes back to Week, where the exercise counts as done once its sets are in', async () => {
  await openLateralRaise();
  for (let i = 0; i < 3; i++) await fireEvent.press(logButton());
  await fireEvent.press(screen.getByRole('button', { name: 'Back to Day 1 · Shoulders & Traps' }));
  expect(appNavigation.getCurrentRoute()?.name).toBe('Week');
  expect(screen.getByRole('button', { name: 'Lateral Raise, 3 of 3 sets, done' })).toBeOnTheScreen();
});

it('opens How to with the spotting note, the cues and a video search', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  await openLateralRaise();
  await fireEvent.press(screen.getByRole('button', { name: 'Spot it · cues · video' }));
  expect(screen.getByRole('header', { name: 'How to' })).toBeOnTheScreen();
  expect(screen.getByText(getPattern('lateral_raise')!.spotIt!)).toBeOnTheScreen();
  expect(screen.getByText(getPattern('lateral_raise')!.cues[0])).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('link', { name: 'Watch on YouTube ↗' }));
  expect(open).toHaveBeenCalledWith(getPattern('lateral_raise')!.youtube);

  await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('header', { name: 'How to' })).not.toBeOnTheScreen();
});

it('picks a range of motion in Equipment, and How to follows it', async () => {
  // Dip has two ranges of motion and one way to load it.
  const plan = structuredClone(validPlanJson);
  plan.days[0].exercises[0] = { ...plan.days[0].exercises[0], patternId: 'dip', targetWeightKg: 40 };
  await AsyncStorage.setItem('workouter:plan:3', JSON.stringify(plan));
  await renderApp();
  await fireEvent.press(await screen.findByRole('button', { name: /^Dip, 0 of 3 sets/ }));

  await fireEvent.press(screen.getByRole('button', { name: /Assisted machine/ }));
  expect(screen.getByText('Range of motion')).toBeOnTheScreen();
  expect(screen.queryByText('Switching is recorded. The weights on offer change with it.')).not.toBeOnTheScreen();
  expect(screen.getByRole('radio', { name: /Upright \(triceps\) · planned/ })).toBeChecked();
  await fireEvent.press(screen.getByRole('radio', { name: /Leaning \(chest\)/ }));
  await waitFor(async () => expect((await stored()).romVariant).toBe('leaning'));

  await fireEvent.press(screen.getByRole('button', { name: 'Spot it · cues · video' }));
  expect(screen.getByText(getPattern('dip')!.romVariants!.leaning.cues[0])).toBeOnTheScreen();
  expect(screen.queryByText(getPattern('dip')!.romVariants!.upright.cues[0])).not.toBeOnTheScreen();
});

it('drops the rest timer once the last set is removed', async () => {
  await openLateralRaise();
  await fireEvent.press(logButton());
  expect(screen.getByLabelText(/^Rest /)).toBeOnTheScreen();
  await fireEvent.press(bead('Set 1'));
  await fireEvent.press(screen.getByRole('button', { name: 'Remove set 1' }));
  expect(screen.queryByLabelText(/^Rest /)).not.toBeOnTheScreen();
  expect(logButton()).toHaveAccessibleName('Log set 1, 5 × 15');
});


it('marks the planned equipment and picks the one in use, before and after a switch', async () => {
  await openLateralRaise();
  const radio = (name: RegExp) => screen.getByRole('radio', { name });
  await fireEvent.press(screen.getByRole('button', { name: /^Dumbbell/ }));
  expect(radio(/^Dumbbell · planned/)).toBeChecked();
  expect(within(radio(/^Weight stack/)).getByText('Weight stack')).toBeOnTheScreen();
  expect(radio(/^Weight stack/)).not.toBeChecked();

  await fireEvent.press(radio(/^Weight stack/));
  await fireEvent.press(screen.getByRole('button', { name: /^Weight stack/ }));
  expect(radio(/^Weight stack/)).toBeChecked();
  expect(radio(/^Dumbbell · planned/)).not.toBeChecked();
});

it('shows the muscle, and marks only the planned range of motion', async () => {
  const plan = structuredClone(validPlanJson);
  plan.days[0].exercises[0] = { ...plan.days[0].exercises[0], patternId: 'dip', targetWeightKg: 40 };
  await AsyncStorage.setItem('workouter:plan:3', JSON.stringify(plan));
  await renderApp();
  await fireEvent.press(await screen.findByRole('button', { name: /^Dip, 0 of 3 sets/ }));
  expect(screen.getByText('Arms')).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: /Assisted machine/ }));
  const leaning = screen.getByRole('radio', { name: /^Leaning \(chest\)/ });
  expect(within(leaning).getByText('Leaning (chest)')).toBeOnTheScreen();
  expect(leaning).not.toBeChecked();
});

it('pages between exercises, with Previous off on the first', async () => {
  await openLateralRaise();
  expect(screen.getByText('How it felt')).toBeOnTheScreen();
  expect(screen.getByText('Outcome')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Previous exercise' })).toBeDisabled();
  await fireEvent.press(screen.getByRole('button', { name: 'Next exercise' }));
  expect(screen.getByRole('header', { name: 'Shrug' })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Previous exercise' }));
  expect(screen.getByRole('header', { name: 'Lateral Raise' })).toBeOnTheScreen();
});

it('+ Add a set leaves a correction and goes to the next set', async () => {
  await openLateralRaise();
  await fireEvent.press(logButton());
  await fireEvent.press(bead('Set 1'));
  expect(logButton()).toHaveAccessibleName('Update set 1, 5 × 15');
  await fireEvent.press(screen.getByRole('button', { name: '+ Add a set' }));
  expect(logButton()).toHaveAccessibleName('Log set 2, 5 × 15');
  expect(bead('Set 2')).toHaveAccessibleName('Set 2, now');
});

/* --------------------------------------------------------------- rest bar */

describe('the rest bar', () => {
  const rest = () => screen.queryByLabelText(/^Rest /);

  it('appears when a set is logged, and not before', async () => {
    await openLateralRaise();
    expect(rest()).not.toBeOnTheScreen();

    await fireEvent.press(logButton());
    expect(rest()).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Rest 0:0\d of 1:00$/)).toBeOnTheScreen();
  });

  it('stays out of the way with the rest timer turned off, however many sets are in', async () => {
    await AsyncStorage.setItem('workouter.restTimer', 'off');
    await openLateralRaise();

    await fireEvent.press(logButton());
    await fireEvent.press(logButton());
    expect(bead('Set 2')).toHaveAccessibleName('Set 2, 5×15');
    expect(rest()).not.toBeOnTheScreen();
    // The clock still runs underneath, so turning the timer back on needs no new set.
    await waitFor(async () => expect(await stored()).toMatchObject({ restStartedAt: expect.any(Number) }));
  });

  it('hides while a set is being corrected and comes back when it is left', async () => {
    await openLateralRaise();
    await fireEvent.press(logButton());
    expect(rest()).toBeOnTheScreen();

    await fireEvent.press(bead('Set 1'));
    expect(rest()).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(rest()).toBeOnTheScreen();
  });

  it('is not drawn for an exercise whose rest clock is running but has no set in it', async () => {
    // What is left when the only set was removed.
    await AsyncStorage.setItem(
      'workouter:draft:3',
      JSON.stringify({ week: 3, generalNotes: '', exercises: { '1:0': { sets: [], notes: '', restStartedAt: Date.now() } } }),
    );
    await openLateralRaise();

    expect(rest()).not.toBeOnTheScreen();
    expect(logButton()).toHaveAccessibleName('Log set 1, 5 × 15');
  });

  it('is drawn for a set that was logged before the app was reopened', async () => {
    await AsyncStorage.setItem(
      'workouter:draft:3',
      JSON.stringify({ week: 3, generalNotes: '', exercises: { '1:0': { sets: [{ weightKg: 5, reps: 15 }], notes: '', restStartedAt: Date.now() } } }),
    );
    await renderApp();
    await fireEvent.press(await screen.findByRole('button', { name: /^Lateral Raise, 1 of 3 sets/ }));

    expect(rest()).toBeOnTheScreen();
  });

  describe('on a short screen', () => {
    const windowOf = Dimensions.get('window');
    beforeEach(() => Dimensions.set({ window: { ...windowOf, width: 360, height: 640 } }));
    afterEach(() => Dimensions.set({ window: windowOf }));

    it('gives its place to the question of how it felt, and returns once that is answered', async () => {
      await openLateralRaise();
      for (let i = 0; i < 3; i++) await fireEvent.press(logButton());

      expect(screen.getByText('All 3 sets logged. How did it feel?')).toBeOnTheScreen();
      expect(rest()).not.toBeOnTheScreen();

      await fireEvent.press(screen.getByRole('button', { name: 'It felt Hard' }));
      expect(screen.queryByText('All 3 sets logged. How did it feel?')).not.toBeOnTheScreen();
      expect(rest()).toBeOnTheScreen();
    });

    it('is shown beside no question while sets are still to log', async () => {
      await openLateralRaise();
      await fireEvent.press(logButton());

      expect(screen.queryByText(/How did it feel\?/)).not.toBeOnTheScreen();
      expect(rest()).toBeOnTheScreen();
    });
  });

  it('shares the panel with the question of how it felt on a tall screen', async () => {
    await openLateralRaise();
    for (let i = 0; i < 3; i++) await fireEvent.press(logButton());

    expect(screen.getByText('All 3 sets logged. How did it feel?')).toBeOnTheScreen();
    expect(rest()).toBeOnTheScreen();
  });
});

/* ------------------------------------------------------ remove from today */

describe('Remove from today', () => {
  const offPlanDay = {
    week: 3,
    generalNotes: '',
    exercises: {},
    offPlan: { '1': [{ id: 'x1', patternId: 'face_pull', implement: 'pin_stack' }] },
  };
  const draft = async () => JSON.parse((await AsyncStorage.getItem('workouter:draft:3')) ?? '{}');

  it('takes an off-plan exercise with no sets off the day and goes back to Week', async () => {
    await AsyncStorage.setItem('workouter:draft:3', JSON.stringify(offPlanDay));
    await renderApp();
    await fireEvent.press(await screen.findByRole('button', { name: /^Face Pull, off-plan/ }));
    expect(screen.getByRole('header', { name: 'Face Pull' })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Remove from today' }));

    expect(screen.getByRole('header', { name: 'Week 3' })).toBeOnTheScreen();
    expect(appNavigation.getCurrentRoute()?.name).toBe('Week');
    expect(screen.queryByRole('button', { name: /^Face Pull/ })).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Lateral Raise, 0 of 3 sets' })).toBeOnTheScreen();
    await waitFor(async () => expect((await draft()).offPlan ?? {}).toEqual({}));
  });

  it('takes off only the one asked, leaving another off-plan exercise on the day', async () => {
    await AsyncStorage.setItem(
      'workouter:draft:3',
      JSON.stringify({
        ...offPlanDay,
        offPlan: { '1': [...offPlanDay.offPlan['1'], { id: 'x2', patternId: 'bicep_curl', implement: 'dumbbell' }] },
      }),
    );
    await renderApp();
    await fireEvent.press(await screen.findByRole('button', { name: /^Face Pull, off-plan/ }));

    await fireEvent.press(screen.getByRole('button', { name: 'Remove from today' }));

    expect(screen.getByRole('button', { name: /^Bicep Curl, off-plan/ })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Face Pull/ })).not.toBeOnTheScreen();
    await waitFor(async () => expect((await draft()).offPlan['1'].map((e: { id: string }) => e.id)).toEqual(['x2']));
  });

  it('is never offered on a planned exercise', async () => {
    await openLateralRaise();
    expect(screen.queryByRole('button', { name: 'Remove from today' })).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Machine busy? Swap' })).toBeOnTheScreen();

    // Not after a set either, when the swap has gone.
    await fireEvent.press(logButton());
    expect(screen.queryByRole('button', { name: 'Remove from today' })).not.toBeOnTheScreen();
  });
});
