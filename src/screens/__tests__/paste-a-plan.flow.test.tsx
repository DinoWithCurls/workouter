import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';

import { ApiError, type Client } from '@/api/client';
import type { DayPlan } from '@/api/schema';
import type { Plan } from '@/schema';
import { exerciseKey } from '@/store/log';
import { appNavigation, renderApp, teardownApp } from '@/test/app';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

/**
 * Paste a plan, end to end: the real app with week 6 on the server and the network
 * faked. The server is the test: what it says of a plan, and whether it takes it.
 */

afterEach(teardownApp);

type Slot = Omit<DayPlan['exercises'][number], 'slotId'>;
type World = { version: number; days: { day: number; type: string; label: string; exercises: Slot[] }[] };

const slot = (patternId: string, targetWeightKg: number | null = 20): Slot => ({
  patternId,
  targetSets: 3,
  targetReps: '10-12',
  targetWeightKg,
  restSeconds: 60,
});

/** Week 6 on the server: day 1 push with a lateral raise, day 2 pull. */
const makeWorld = (): World => ({
  version: 1,
  days: [
    { day: 1, type: 'push', label: 'Push', exercises: [slot('seated_chest_press', 40), slot('lateral_raise', 5)] },
    { day: 2, type: 'pull', label: 'Pull', exercises: [slot('lat_pulldown', 30)] },
  ],
});

/** The plan the user pastes: day 1 has no lateral raise. */
const pasted: Plan = {
  week: 6,
  phase: 'build',
  generatedAt: '2026-10-14',
  coachNotes: '',
  days: [
    {
      dayNumber: 1,
      label: 'Push',
      exercises: [
        { patternId: 'seated_chest_press', targetSets: 3, targetReps: '8-12', targetWeightKg: 42.5, restSeconds: 90, notes: '' },
        { patternId: 'pec_deck_fly', targetSets: 3, targetReps: '12-15', targetWeightKg: 30, restSeconds: 60, notes: '' },
      ],
    },
    {
      dayNumber: 2,
      label: 'Pull',
      exercises: [{ patternId: 'lat_pulldown', targetSets: 3, targetReps: '10-12', targetWeightKg: 30, restSeconds: 90, notes: '' }],
    },
  ],
};

function makeServer(world: World, over: Partial<Record<keyof Client, unknown>> = {}) {
  const checkPlan = jest.fn(async () => ({ findings: [] as unknown[] }));
  const putPlan = jest.fn(async (_week: number, plan: Plan) => {
    world.version++;
    world.days = plan.days.map((d) => ({ day: d.dayNumber, type: d.label.toLowerCase(), label: d.label, exercises: d.exercises }));
    return { stored: true, findings: [] };
  });
  const client = {
    weeks: async () => ({
      weeks: [{ week: 6, plan: 'generated', planDays: world.days.length, phase: 'build', trainedDays: 0, sets: 0 }],
    }),
    week: async () => ({
      week: 6,
      phase: 'build',
      days: world.days.map((d) => ({ day: d.day, type: d.type, label: d.label, plan: 'ready', log: 'none', offPlanAllowed: true })),
    }),
    dayPlan: async (_w: number, day: number) => {
      const d = world.days.find((x) => x.day === day);
      return d
        ? ({
            day,
            label: d.label,
            source: 'generated',
            exercises: d.exercises.map((e, i) => ({ ...e, slotId: `v${world.version}-${day}-${i}` })),
          } satisfies DayPlan)
        : null;
    },
    dayLog: async () => null,
    putDayLog: async () => ({ etag: '"1"', stored: { stored: true, week: 6, day: 1, changed: true } }),
    profile: async () => ({}),
    profileView: async () => ({ profile: {}, names: {} }),
    checkPlan,
    putPlan,
    ...over,
  } as unknown as Client;
  return { client, checkPlan, putPlan };
}

const set = (weightKg: number, reps: number) => ({ weightKg, reps });
const sets = (...s: ReturnType<typeof set>[]) => ({ sets: s, notes: '', difficulty: 'moderate' });

/** What the phone has before the paste: two sets on the lateral raise, day 1's second exercise. */
async function seedLog() {
  await AsyncStorage.clear();
  await AsyncStorage.setItem(
    'workouter:draft:6',
    JSON.stringify({ week: 6, generalNotes: '', exercises: { [exerciseKey(1, 1)]: sets(set(5, 15), set(5, 14)) } }),
  );
}

async function openPaste(server: Client) {
  await renderApp(server);
  await screen.findByRole('button', { name: /^Lateral Raise, 2 of 3 sets/ });
  await act(async () => appNavigation.navigate('PasteAPlan'));
  return screen.getByLabelText('The plan, as JSON');
}

const paste = (box: unknown, text: string) => fireEvent.changeText(box as never, text);
const check = () => fireEvent.press(screen.getByRole('button', { name: 'Check the plan' }));
const usePlan = () => screen.getByRole('button', { name: /Use this plan|Saving/ });
const phonePlan = async () => JSON.parse((await AsyncStorage.getItem('workouter:plan:6')) as string) as Plan;

describe('a plan that is valid', () => {
  it('offers a file or a check, and writes out eight findings before "and n more"', async () => {
    await seedLog();
    const { client, checkPlan } = makeServer(makeWorld());
    checkPlan.mockResolvedValue({
      findings: Array.from({ length: 9 }, (_, i) => ({ severity: 'warn', check: 'rungs', where: `day 1 · ${i}`, message: `Finding ${i + 1}.` })),
    });
    const box = await openPaste(client);
    expect(screen.getByRole('button', { name: 'Open a file' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Check the plan' })).toBeDisabled();

    await paste(box, JSON.stringify(pasted));
    await check();
    expect(await screen.findByText('Finding 8.')).toBeOnTheScreen();
    expect(screen.queryByText('Finding 9.')).toBeNull();
    expect(screen.getByText('and 1 more')).toBeOnTheScreen();
  });

  it('shows what it is and what the server says, then stores it on the server and the week shows it, the logged set kept off-plan', async () => {
    await seedLog();
    const world = makeWorld();
    const { client, checkPlan, putPlan } = makeServer(world);
    checkPlan.mockResolvedValue({
      findings: [{ severity: 'warn', check: 'rungs', where: 'day 1 · seated_chest_press', message: 'Up 2.5 kg, a rung above.' }],
    });
    const box = await openPaste(client);

    await paste(box, JSON.stringify(pasted));
    await check();

    expect(await screen.findByRole('header', { name: 'Week 6 · build · 2 training days' })).toBeOnTheScreen();
    expect(screen.getByText('Push')).toBeOnTheScreen();
    expect(screen.getAllByText('2 exercises')).toHaveLength(1);
    expect(screen.getByText('1 exercise')).toBeOnTheScreen();
    expect(screen.getByText("This replaces Week 6's plan. Anything you logged against it is kept, marked off-plan.")).toBeOnTheScreen();
    expect(await screen.findByText('Up 2.5 kg, a rung above.')).toBeOnTheScreen();
    expect(screen.getByText('warn · day 1 · seated_chest_press')).toBeOnTheScreen();
    expect(checkPlan).toHaveBeenCalledWith(6, expect.objectContaining({ week: 6 }));
    expect(putPlan).not.toHaveBeenCalled();
    // Nothing has changed on the phone yet.
    expect((await phonePlan()).days[0].exercises.map((e) => e.patternId)).toEqual(['seated_chest_press', 'lateral_raise']);

    await fireEvent.press(usePlan());

    await waitFor(() => expect(putPlan).toHaveBeenCalledTimes(1));
    expect(putPlan.mock.calls[0][0]).toBe(6);
    // The phone takes the stored week back from the server, and shows it.
    await waitFor(() => expect(appNavigation.getCurrentRoute()?.name).toBe('Week'));
    expect(await screen.findByRole('button', { name: /^Pec-Deck Fly, 0 of 3 sets/ })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Lateral Raise, 2 of 3/ })).toBeNull();
    // The set the user logged is still there, on the same day, as off-plan work.
    expect(await screen.findByRole('button', { name: /^Lateral Raise, off-plan, 2 sets/ })).toBeOnTheScreen();
    await waitFor(async () =>
      expect((await phonePlan()).days[0].exercises.map((e) => e.patternId)).toEqual(['seated_chest_press', 'pec_deck_fly']),
    );
    // And on disk, once the auto-save has had its turn.
    await waitFor(async () => {
      const draft = JSON.parse((await AsyncStorage.getItem('workouter:draft:6')) as string);
      expect(draft.exercises[exerciseKey(1, 'x1')].sets).toEqual([set(5, 15), set(5, 14)]);
    });
  });

  it('shows the preview while the server is still checking, and waits for it before the plan can be used', async () => {
    await seedLog();
    let answer: (v: { findings: unknown[] }) => void = () => {};
    const { client, putPlan } = makeServer(makeWorld(), {
      checkPlan: jest.fn(() => new Promise((res) => (answer = res))),
    });
    const box = await openPaste(client);

    await paste(box, JSON.stringify(pasted));
    await check();

    expect(await screen.findByText('Checking the plan with the server…')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Week 6 · build · 2 training days' })).toBeOnTheScreen();
    expect(usePlan()).toBeDisabled();
    await fireEvent.press(usePlan());
    expect(putPlan).not.toHaveBeenCalled();

    await act(async () => answer({ findings: [] }));
    expect(await screen.findByText("The server's checks found nothing to flag.")).toBeOnTheScreen();
    expect(usePlan()).toBeEnabled();
  });

  it.each([
    ['is offline', new ApiError(0, 'offline', 'Network request failed')],
    ['is down', new ApiError(503, 'http_503', 'Service Unavailable')],
  ])('refuses the paste when the server %s: the plan cannot be used, nothing is sent or saved', async (_, error) => {
    await seedLog();
    const { client, putPlan } = makeServer(makeWorld(), { checkPlan: jest.fn().mockRejectedValue(error) });
    const box = await openPaste(client);
    const before = await phonePlan();

    await paste(box, JSON.stringify(pasted));
    await check();

    expect(await screen.findByText(/can't be reached, so this plan can't be used yet/)).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Week 6 · build · 2 training days' })).toBeOnTheScreen();
    expect(usePlan()).toBeDisabled();
    await fireEvent.press(usePlan());
    expect(putPlan).not.toHaveBeenCalled();
    expect(await phonePlan()).toEqual(before);
  });

  it('says why when the server turns the plan down on the check, and does not offer to use it', async () => {
    await seedLog();
    const { client, putPlan } = makeServer(makeWorld(), {
      checkPlan: jest.fn().mockRejectedValue(new ApiError(400, 'invalid', 'plan.week is 6 but the days say 7.')),
    });
    const box = await openPaste(client);

    await paste(box, JSON.stringify(pasted));
    await check();

    expect(await screen.findByText("The server won't take this plan: plan.week is 6 but the days say 7.")).toBeOnTheScreen();
    expect(usePlan()).toBeDisabled();
    expect(putPlan).not.toHaveBeenCalled();
  });

  it('stays on the screen with the server’s words when it will not store the plan, and leaves the phone’s plan alone', async () => {
    await seedLog();
    const { client, putPlan } = makeServer(makeWorld());
    putPlan.mockRejectedValueOnce(new ApiError(409, 'planning', 'The coach is planning a day. Try again when it is done.'));
    const box = await openPaste(client);
    const before = await phonePlan();

    await paste(box, JSON.stringify(pasted));
    await check();
    await screen.findByText("The server's checks found nothing to flag.");
    await fireEvent.press(usePlan());

    expect(await screen.findByText('The coach is planning a day. Try again when it is done.')).toBeOnTheScreen();
    expect(appNavigation.getCurrentRoute()?.name).toBe('PasteAPlan');
    expect(await phonePlan()).toEqual(before);
    expect(screen.getByRole('header', { name: 'Week 6 · build · 2 training days' })).toBeOnTheScreen();

    // Trying again once the coach is done stores it.
    await fireEvent.press(usePlan());
    await waitFor(() => expect(appNavigation.getCurrentRoute()?.name).toBe('Week'));
    expect(putPlan).toHaveBeenCalledTimes(2);
  });

  it('Cancel goes back to the text, which is as the person left it', async () => {
    await seedLog();
    const { client } = makeServer(makeWorld());
    const box = await openPaste(client);

    await paste(box, JSON.stringify(pasted));
    await check();
    await screen.findByText("The server's checks found nothing to flag.");
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.getByRole('button', { name: 'Check the plan' })).toBeOnTheScreen();
    expect(screen.getByLabelText('The plan, as JSON')).toHaveDisplayValue(JSON.stringify(pasted));
  });
});

describe('a paste that is cut short', () => {
  const whole = JSON.stringify(pasted, null, 2);
  const cut = whole.slice(0, whole.indexOf('"dayNumber": 2') + 20);

  it('says where it stopped, asks nothing of the server, and Paste again clears the field', async () => {
    await seedLog();
    const { client, checkPlan } = makeServer(makeWorld());
    const box = await openPaste(client);

    await paste(box, cut);
    await check();

    expect(await screen.findByRole('header', { name: 'It stops in the middle of Day 2…' })).toBeOnTheScreen();
    expect(screen.getByText(/The plan itself may be fine: copy the whole message again/)).toBeOnTheScreen();
    expect(screen.queryByText(/problem/)).toBeNull();
    expect(checkPlan).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Paste again' }));
    expect(screen.getByLabelText('The plan, as JSON')).toHaveDisplayValue('');
    expect(screen.getByRole('button', { name: 'Check the plan' })).toBeDisabled();
  });

  it('says it stops before the first day when it does', async () => {
    await seedLog();
    const { client } = makeServer(makeWorld());
    const box = await openPaste(client);

    await paste(box, '{\n  "week": 6,\n  "phase": "bui');
    await check();

    expect(await screen.findByRole('header', { name: 'It stops before the first day…' })).toBeOnTheScreen();
  });
});

describe('a plan that is wrong', () => {
  /** Ten days, each naming a movement that isn't in the library. */
  const bad = {
    ...pasted,
    days: Array.from({ length: 10 }, (_, i) => ({
      ...pasted.days[0],
      dayNumber: i + 1,
      exercises: [{ ...pasted.days[0].exercises[0], patternId: `nope_${i + 1}` }],
    })),
  };

  it('lists eight problems with their paths, "and 2 more", and copies all ten for the coach', async () => {
    await seedLog();
    const copy = jest.spyOn(Clipboard, 'setStringAsync').mockResolvedValue(true);
    const { client, checkPlan } = makeServer(makeWorld());
    const box = await openPaste(client);

    await paste(box, JSON.stringify(bad));
    await check();

    expect(await screen.findByRole('header', { name: 'The paste is complete, but the plan is wrong' })).toBeOnTheScreen();
    expect(screen.getByText("10 problems. This is the coach's to fix: send these back.")).toBeOnTheScreen();
    expect(screen.getByText('days.0.exercises.0.patternId')).toBeOnTheScreen();
    expect(screen.getByText('days.7.exercises.0.patternId')).toBeOnTheScreen();
    expect(screen.queryByText('days.8.exercises.0.patternId')).toBeNull();
    expect(screen.getByText('and 2 more')).toBeOnTheScreen();
    expect(checkPlan).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Copy all 10 for the coach' }));

    expect(copy).toHaveBeenCalledTimes(1);
    const lines = (copy.mock.calls[0][0] as string).split('\n');
    expect(lines).toHaveLength(10);
    expect(lines[0]).toMatch(/^days\.0\.exercises\.0\.patternId: /);
    expect(lines[9]).toMatch(/^days\.9\.exercises\.0\.patternId: /);
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeOnTheScreen();
    copy.mockRestore();
  });

  it('calls text that is not JSON at all wrong, with one problem, and Back returns to the text', async () => {
    await seedLog();
    const { client } = makeServer(makeWorld());
    const box = await openPaste(client);

    await paste(box, 'Sorry, I could not make a plan this week.');
    await check();

    expect(await screen.findByText("1 problem. This is the coach's to fix: send these back.")).toBeOnTheScreen();
    expect(screen.getByText(/^Not valid JSON/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByLabelText('The plan, as JSON')).toHaveDisplayValue('Sorry, I could not make a plan this week.');
  });
});
