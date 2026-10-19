import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render } from '@testing-library/react-native';
import React, { useEffect } from 'react';

import type { Plan, PlanExercise } from '@/schema';
import { emptyWeekDraft, exerciseKey, type WeekDraft } from '@/store/log';
import { readStoredDraft, StoreActions, StoreProvider, StoreState, useStore, useStoreActions } from '@/store/store';

/**
 * The store is the only module that can lose a week of training. These tests drive
 * the real provider rather than mocking it: what is asserted is what ends up on disk
 * and in state after an action.
 */

const K = {
  plan: (week: number) => `workouter:plan:${week}`,
  draft: (week: number) => `workouter:draft:${week}`,
  weeks: 'workouter:weeks',
  currentWeek: 'workouter:currentWeek',
};

const exercise = (patternId: string): PlanExercise => ({
  patternId,
  targetSets: 3,
  targetReps: '10-12',
  targetWeightKg: 20,
  restSeconds: 60,
  notes: '',
});

const planOf = (week: number, ...ids: string[]): Plan => ({
  week,
  phase: 'build',
  generatedAt: '2026-08-27',
  coachNotes: '',
  days: [{ dayNumber: 1, label: 'Legs', exercises: ids.map(exercise) }],
});

type Sink = { state: StoreState; actions: StoreActions };

/**
 * Publishes the store out to the test through a prop, in an effect.
 *
 * Not by assigning to a module-scope variable during render: `reactCompiler` is on
 * and `react-hooks/globals` rejects that outright, which is the compiler telling
 * you a render may be discarded and you would be reading state that never
 * committed. An effect runs strictly after commit, and `act` flushes it.
 */
function Probe({ publish }: { publish: (state: StoreState, actions: StoreActions) => void }) {
  const state = useStore();
  const actions = useStoreActions();
  useEffect(() => {
    publish(state, actions);
  });
  return null;
}

/** Mounts the provider and waits for hydration to finish. */
async function mountStore(): Promise<Sink> {
  // Written from the callback, which runs in test scope — the compiler treats
  // props as immutable, so the component hands the values out rather than
  // writing them into something it was given.
  const sink = {} as Sink;
  const publish = (state: StoreState, actions: StoreActions) => {
    sink.state = state;
    sink.actions = actions;
  };

  await act(async () => {
    render(
      <StoreProvider>
        <Probe publish={publish} />
      </StoreProvider>,
    );
  });
  return sink;
}

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('hydration', () => {
  it('finishes launch even when a stored value is unreadable', async () => {
    // What a write interrupted by the OS leaves behind.
    await AsyncStorage.setItem(K.weeks, '[3]');
    await AsyncStorage.setItem(K.currentWeek, '3');
    await AsyncStorage.setItem(K.plan(3), '{"week":3,"days":[{"dayNum');

    const store = await mountStore();

    // `ready` is what App.tsx holds the splash screen on; it must become true even
    // when hydration throws, or the app never launches.
    expect(store.state.ready).toBe(true);
    expect(store.state.plan).toBeNull();
  });

  it('restores the current week', async () => {
    const plan = planOf(3, 'leg_press');
    await AsyncStorage.setItem(K.weeks, '[3]');
    await AsyncStorage.setItem(K.currentWeek, '3');
    await AsyncStorage.setItem(K.plan(3), JSON.stringify(plan));

    const store = await mountStore();

    expect(store.state.ready).toBe(true);
    expect(store.state.plan?.week).toBe(3);
  });

  it('opens the newest listed week when no week is current, as GymTracker storage can be', async () => {
    await AsyncStorage.multiSet([
      [K.weeks, '[3,5,null]'],
      [K.plan(5), JSON.stringify(planOf(5, 'leg_press'))],
    ]);

    const store = await mountStore();

    expect(store.state.plan?.week).toBe(5);
    expect(store.state.draft?.week).toBe(5);
  });
});

describe('importPlan', () => {
  it('keeps a log recorded against the same week, and follows a movement that moved', async () => {
    const previous = planOf(5, 'leg_press', 'plank');
    const draft: WeekDraft = emptyWeekDraft(5);
    draft.exercises[exerciseKey(1, 0)] = {
      sets: [{ weightKg: 80, reps: 12 }],
      notes: '',
    };

    await AsyncStorage.setItem(K.weeks, '[5]');
    await AsyncStorage.setItem(K.currentWeek, '5');
    await AsyncStorage.setItem(K.plan(5), JSON.stringify(previous));
    await AsyncStorage.setItem(K.draft(5), JSON.stringify(draft));

    const store = await mountStore();

    // The replan puts the plank first, so leg_press moves to index 1.
    await act(async () => {
      await store.actions.importPlan(planOf(5, 'plank', 'leg_press'));
    });

    expect(store.state.draft?.exercises[exerciseKey(1, 1)]?.sets).toEqual([{ weightKg: 80, reps: 12 }]);
    expect(store.state.draft?.exercises[exerciseKey(1, 0)]).toBeUndefined();

    // And the remap is on disk, not only in memory — a crash before the next
    // debounced save must not restore the misattribution.
    const stored = JSON.parse((await AsyncStorage.getItem(K.draft(5))) as string) as WeekDraft;
    expect(stored.exercises[exerciseKey(1, 1)]?.sets).toEqual([{ weightKg: 80, reps: 12 }]);
  });

  it('keeps a log on a movement the replacement lacks, off-plan, in memory and on disk', async () => {
    const draft: WeekDraft = emptyWeekDraft(5);
    draft.exercises[exerciseKey(1, 0)] = { sets: [{ weightKg: 80, reps: 12 }], notes: 'knee fine', difficulty: 'easy' };
    await AsyncStorage.multiSet([
      [K.weeks, '[5]'],
      [K.currentWeek, '5'],
      [K.plan(5), JSON.stringify(planOf(5, 'leg_press', 'plank'))],
      [K.draft(5), JSON.stringify(draft)],
    ]);
    const store = await mountStore();

    await act(async () => {
      await store.actions.importPlan(planOf(5, 'hack_squat', 'plank'));
    });

    const key = exerciseKey(1, 'x1');
    expect(store.state.draft?.offPlan?.['1']?.map((e) => e.patternId)).toEqual(['leg_press']);
    expect(store.state.draft?.exercises[key]).toMatchObject({ sets: [{ weightKg: 80, reps: 12 }], notes: 'knee fine', difficulty: 'easy' });
    const stored = JSON.parse((await AsyncStorage.getItem(K.draft(5))) as string) as WeekDraft;
    expect(stored.exercises[key]?.sets).toEqual([{ weightKg: 80, reps: 12 }]);
  });

  it('registers a new week and makes it current', async () => {
    await AsyncStorage.setItem(K.weeks, '[7,3]');
    const store = await mountStore();

    await act(async () => {
      await store.actions.importPlan(planOf(6, 'leg_press'));
    });

    expect(store.state.plan?.week).toBe(6);
    expect(await AsyncStorage.getItem(K.currentWeek)).toBe('6');
    // In order, so the launch fallback's newest is the last.
    expect(await AsyncStorage.getItem(K.weeks)).toBe('[3,6,7]');
  });
});

describe('off-plan work', () => {
  async function mounted() {
    await AsyncStorage.multiSet([
      [K.weeks, '[5]'],
      [K.currentWeek, '5'],
      [K.plan(5), JSON.stringify(planOf(5, 'leg_press', 'plank'))],
    ]);
    return mountStore();
  }

  it('adding and removing mark the day unsent, and log by the off-plan id', async () => {
    const store = await mounted();
    await act(async () => store.actions.addOffPlan(1, { patternId: 'hack_squat', insteadOf: 0 }));
    expect(store.state.draft?.offPlan).toEqual({ '1': [{ id: 'x1', patternId: 'hack_squat', insteadOf: 0 }] });
    expect(store.state.unsent['5:1']).toBe(1);

    await act(async () => store.actions.logSet(1, 'x1', { weightKg: 40, reps: 10 }));
    expect(store.state.draft?.exercises[exerciseKey(1, 'x1')]?.sets).toEqual([{ weightKg: 40, reps: 10 }]);

    // With a set in it stays; the edit still counts.
    await act(async () => store.actions.removeOffPlan(1, 'x1'));
    expect(store.state.draft?.offPlan?.['1']).toHaveLength(1);
    expect(store.state.unsent['5:1']).toBe(3);

    await act(async () => store.actions.removeSet(1, 'x1', 0));
    await act(async () => store.actions.removeOffPlan(1, 'x1'));
    expect(store.state.draft?.offPlan).toEqual({});
    expect(store.state.draft?.exercises).not.toHaveProperty(exerciseKey(1, 'x1'));
  });

  it("fills the server's off-plan work into a day this phone added none to, and only then", async () => {
    const store = await mounted();
    const server = {
      exercises: { [exerciseKey(1, 'x1')]: { sets: [{ weightKg: 40, reps: 10 }], notes: '' } },
      offPlan: [{ id: 'x1', patternId: 'hack_squat' }],
    };
    await act(async () => store.actions.fillDraft(5, 1, server));
    expect(store.state.draft?.offPlan).toEqual({ '1': server.offPlan });
    expect(store.state.draft?.exercises[exerciseKey(1, 'x1')]?.sets).toEqual([{ weightKg: 40, reps: 10 }]);

    // A day with its own off-plan work keeps it, and the server's isn't mixed in.
    await act(async () => store.actions.addOffPlan(2, { patternId: 'face_pull' }));
    const other = {
      exercises: { [exerciseKey(2, 'x1')]: { sets: [{ weightKg: 9, reps: 9 }], notes: '' } },
      offPlan: [{ id: 'x1', patternId: 'shrug' }],
    };
    await act(async () => store.actions.fillDraft(5, 2, other));
    expect(store.state.draft?.offPlan?.['2']).toEqual([{ id: 'x2', patternId: 'face_pull' }]);
    expect(store.state.draft?.exercises).not.toHaveProperty(exerciseKey(2, 'x1'));
  });
});

describe('completeDay', () => {
  async function mounted() {
    await AsyncStorage.multiSet([
      [K.weeks, '[5]'],
      [K.currentWeek, '5'],
      [K.plan(5), JSON.stringify(planOf(5, 'leg_press', 'plank'))],
    ]);
    return mountStore();
  }

  it('gives what is not done its outcome, and completes the day and marks it unsent', async () => {
    const store = await mounted();
    await act(async () => store.actions.logSet(1, 0, { weightKg: 80, reps: 12 }));
    expect(store.state.completed).toEqual([]);

    await act(async () => store.actions.completeDay(1));

    expect(store.state.completed).toEqual(['5:1']);
    expect(store.state.draft?.exercises[exerciseKey(1, 0)]).toMatchObject({ outcome: 'incomplete', sets: [{ weightKg: 80, reps: 12 }] });
    expect(store.state.draft?.exercises[exerciseKey(1, 1)]).toMatchObject({ outcome: 'skipped', sets: [] });
    expect(store.state.unsent['5:1']).toBe(2);
  });

  it('completes a day once: a second press changes nothing, even after the day was sent', async () => {
    const store = await mounted();
    await act(async () => store.actions.logSet(1, 0, { weightKg: 80, reps: 12 }));

    await act(async () => {
      store.actions.completeDay(1);
      store.actions.completeDay(1);
    });
    expect(store.state.completed).toEqual(['5:1']);
    expect(store.state.unsent['5:1']).toBe(2);

    await act(async () => store.actions.markSent('5:1', 2));
    await act(async () => store.actions.completeDay(1));
    expect(store.state.unsent).toEqual({});
  });

  it('is remembered after a restart', async () => {
    const store = await mounted();
    await act(async () => store.actions.logSet(1, 0, { weightKg: 80, reps: 12 }));
    await act(async () => store.actions.completeDay(1));
    expect(JSON.parse((await AsyncStorage.getItem('workouter:completed')) as string)).toEqual(['5:1']);

    const again = await mountStore();
    expect(again.state.completed).toEqual(['5:1']);
    // And a restarted store still refuses a second completion.
    await act(async () => again.actions.markSent('5:1', 2));
    await act(async () => again.actions.completeDay(1));
    expect(again.state.unsent).toEqual({});
  });

  it('survives an unreadable stored value', async () => {
    await AsyncStorage.setItem('workouter:completed', '["5:1"');
    const store = await mountStore();
    expect(store.state.ready).toBe(true);
    expect(store.state.completed).toEqual([]);
  });
});

describe('flushDraft', () => {
  async function withWeek() {
    await AsyncStorage.multiSet([
      [K.weeks, '[5]'],
      [K.currentWeek, '5'],
      [K.plan(5), JSON.stringify(planOf(5, 'leg_press'))],
    ]);
    return mountStore();
  }

  it('writes the log now, not after the auto-save’s pause, and returns what it wrote', async () => {
    const store = await withWeek();
    await act(async () => store.actions.logSet(1, 0, { weightKg: 80, reps: 12 }));
    // The auto-save waits 250 ms; nothing is on disk yet.
    expect(await AsyncStorage.getItem(K.draft(5))).toBeNull();

    let written: WeekDraft | null = null;
    await act(async () => {
      written = await store.actions.flushDraft();
    });

    expect(written!.exercises[exerciseKey(1, 0)].sets).toEqual([{ weightKg: 80, reps: 12 }]);
    const stored = await readStoredDraft(5);
    expect(stored?.exercises[exerciseKey(1, 0)].sets).toEqual([{ weightKg: 80, reps: 12 }]);
  });

  it('returns null when there is no log to write', async () => {
    const store = await mountStore();
    await expect(store.actions.flushDraft()).resolves.toBeNull();
  });

  it('rejects when the write fails, so nobody says a log is safe that is not', async () => {
    const store = await withWeek();
    // The storage mock is itself a `jest.fn`, so a one-off answer is queued on it directly.
    (AsyncStorage.setItem as jest.Mock).mockRejectedValueOnce(new Error('disk full'));
    await expect(store.actions.flushDraft()).rejects.toThrow('disk full');
  });
});

describe('readStoredDraft', () => {
  it('is null when nothing is stored, and rejects when it cannot tell', async () => {
    await expect(readStoredDraft(5)).resolves.toBeNull();

    await AsyncStorage.setItem(K.draft(5), '{"week":5,"exercises":{"1:0":{"sets":[{"weig');
    await expect(readStoredDraft(5)).rejects.toThrow();

    (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error('unreadable'));
    await expect(readStoredDraft(5)).rejects.toThrow('unreadable');
  });
});
