import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render } from '@testing-library/react-native';
import React, { useEffect } from 'react';

import type { Plan, PlanExercise } from '@/schema';
import { emptyWeekDraft, exerciseKey, type WeekDraft } from '@/store/log';
import { StoreActions, StoreProvider, StoreState, useStore, useStoreActions } from '@/store/store';

/**
 * The store had no tests, and it is the only module that can lose a week of
 * training. `async-storage-mock` was already wired in `jest.setup.js`, so the
 * fixture cost was never the reason.
 *
 * These drive the real provider rather than mocking it: what is being asserted is
 * what ends up on disk and in state after an action, which is the whole job.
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

    // `ready` is what App.tsx holds the splash screen on. Before this was a
    // `finally`, the throw above left it false forever and the app never launched.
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
    expect(store.state.weeks).toEqual([3]);
  });
});

describe('importPlan', () => {
  it('keeps a log recorded against the same week, and follows a movement that moved', async () => {
    const previous = planOf(5, 'leg_press', 'plank');
    const draft: WeekDraft = emptyWeekDraft(5);
    draft.exercises[exerciseKey(1, 0)] = {
      sets: [{ weightKg: 80, reps: 12 }],
      completed: false,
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

  it('registers a new week and makes it current', async () => {
    const store = await mountStore();

    await act(async () => {
      await store.actions.importPlan(planOf(6, 'leg_press'));
    });

    expect(store.state.weeks).toEqual([6]);
    expect(store.state.plan?.week).toBe(6);
    expect(await AsyncStorage.getItem(K.currentWeek)).toBe('6');
  });
});

describe('deleteWeek', () => {
  it('falls back to the newest week left when the active one is deleted', async () => {
    const store = await mountStore();
    await act(async () => {
      await store.actions.importPlan(planOf(5, 'leg_press'));
      await store.actions.importPlan(planOf(6, 'plank'));
    });

    await act(async () => {
      await store.actions.deleteWeek(6);
    });

    expect(store.state.weeks).toEqual([5]);
    expect(store.state.plan?.week).toBe(5);
    expect(await AsyncStorage.getItem(K.plan(6))).toBeNull();
  });

  it('empties the app when the last week is deleted', async () => {
    const store = await mountStore();
    await act(async () => {
      await store.actions.importPlan(planOf(5, 'leg_press'));
    });

    await act(async () => {
      await store.actions.deleteWeek(5);
    });

    expect(store.state.weeks).toEqual([]);
    expect(store.state.plan).toBeNull();
    expect(store.state.draft).toBeNull();
    expect(await AsyncStorage.getItem(K.currentWeek)).toBeNull();
  });

  it('leaves the active week alone when a different one is deleted', async () => {
    const store = await mountStore();
    await act(async () => {
      await store.actions.importPlan(planOf(5, 'leg_press'));
      await store.actions.importPlan(planOf(6, 'plank'));
    });

    await act(async () => {
      await store.actions.deleteWeek(5);
    });

    expect(store.state.weeks).toEqual([6]);
    expect(store.state.plan?.week).toBe(6);
  });
});
