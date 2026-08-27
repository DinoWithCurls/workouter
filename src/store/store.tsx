import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { Difficulty, LoggedSet, Plan } from '@/schema';
import { emptyExerciseDraft, emptyWeekDraft, ExerciseDraft, exerciseKey, WeekDraft } from './log';

const K = {
  plan: (week: number) => `workouter:plan:${week}`,
  draft: (week: number) => `workouter:draft:${week}`,
  weeks: 'workouter:weeks',
  currentWeek: 'workouter:currentWeek',
};

/**
 * Reads a stored value, treating anything unreadable as absent.
 *
 * **Storage is not a trusted input.** A write the OS interrupts by killing the app
 * leaves a truncated string behind, and `JSON.parse` throwing on it used to reject
 * the hydration promise below — which left `ready` false forever. `App.tsx` holds
 * the splash screen until `ready`, so one corrupt value bricked the app at launch,
 * with no way out except clearing app data. That is the log.
 *
 * The `ErrorBoundary` cannot help here: it catches throws during render, and this
 * is an async rejection.
 *
 * Losing one unreadable value costs a week at worst and is visible. Never
 * finishing launch costs everything and looks like a hang.
 */
async function readJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export type StoreState = {
  ready: boolean;
  /** null until a plan has been imported. */
  plan: Plan | null;
  draft: WeekDraft | null;
  weeks: number[];
};

export type StoreActions = {
  importPlan: (plan: Plan) => Promise<void>;
  loadWeek: (week: number) => Promise<{ plan: Plan | null; draft: WeekDraft | null }>;
  switchToWeek: (week: number) => Promise<void>;
  deleteWeek: (week: number) => Promise<void>;

  updateExercise: (dayNumber: number, exerciseIndex: number, patch: Partial<ExerciseDraft>) => void;
  logSet: (dayNumber: number, exerciseIndex: number, set: LoggedSet) => void;
  updateSet: (dayNumber: number, exerciseIndex: number, setIndex: number, set: LoggedSet) => void;
  removeSet: (dayNumber: number, exerciseIndex: number, setIndex: number) => void;
  setDifficulty: (dayNumber: number, exerciseIndex: number, d: Difficulty) => void;
  setWeekMeta: (patch: Partial<Pick<WeekDraft, 'bodyweightKg' | 'generalNotes'>>) => void;
};

/**
 * State and actions are separate contexts because they change at completely
 * different rates. The actions never change; the draft changes on every stepper
 * tap. Holding both in one value meant logging a single set produced a new context
 * value and re-rendered every consumer in the app — every other exercise card, the
 * day selector, the header. Now a component that only calls actions never
 * re-renders when the draft moves.
 */
const StateContext = createContext<StoreState | null>(null);
const ActionsContext = createContext<StoreActions | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [draft, setDraft] = useState<WeekDraft | null>(null);
  const [weeks, setWeeks] = useState<number[]>([]);

  // Actions read the current state through refs rather than closing over it, so
  // their identity stays stable for the lifetime of the provider. Closing over
  // `weeks` and `plan` directly would rebuild the actions on every change and
  // reintroduce exactly the re-render cascade this split exists to prevent.
  //
  // Synced in an effect, not during render: a render may be discarded, and writing
  // to a ref during one is how you end up acting on state that never committed.
  // Actions only ever run from event handlers, which is strictly after commit.
  const weeksRef = useRef(weeks);
  const planRef = useRef(plan);

  useEffect(() => {
    weeksRef.current = weeks;
    planRef.current = plan;
  }, [weeks, plan]);

  useEffect(() => {
    (async () => {
      try {
        const [storedWeeks, currentRaw] = await Promise.all([
          readJson<number[]>(K.weeks),
          AsyncStorage.getItem(K.currentWeek),
        ]);

        // Shape-checked, not merely parsed. A value can survive `JSON.parse` and
        // still be the wrong type, and this list is indexed and sorted below.
        const knownWeeks = Array.isArray(storedWeeks)
          ? storedWeeks.filter((w): w is number => typeof w === 'number')
          : [];
        setWeeks(knownWeeks);

        const current = currentRaw ? Number(currentRaw) : knownWeeks[knownWeeks.length - 1];
        if (current != null && !Number.isNaN(current)) {
          const [storedPlan, storedDraft] = await Promise.all([
            readJson<Plan>(K.plan(current)),
            readJson<WeekDraft>(K.draft(current)),
          ]);
          if (storedPlan) setPlan(storedPlan);
          setDraft(storedDraft ?? emptyWeekDraft(current));
        }
      } finally {
        // Launch finishes whatever happened above — see `readJson`. This is a
        // `finally` rather than the last line of the block on purpose: it is the
        // guarantee, not the happy path.
        setReady(true);
      }
    })();
  }, []);

  // Auto-save. Debounced so holding a stepper doesn't hammer AsyncStorage, but
  // short enough that closing the app straight after a set can't lose it.
  useEffect(() => {
    if (!draft) return;
    const timer = setTimeout(() => {
      AsyncStorage.setItem(K.draft(draft.week), JSON.stringify(draft));
    }, 250);
    return () => clearTimeout(timer);
  }, [draft]);

  const actions = useMemo<StoreActions>(() => {
    const mutateExercise = (
      dayNumber: number,
      exerciseIndex: number,
      fn: (d: ExerciseDraft) => ExerciseDraft,
    ) => {
      setDraft((prev) => {
        if (!prev) return prev;
        const key = exerciseKey(dayNumber, exerciseIndex);
        const current = prev.exercises[key] ?? emptyExerciseDraft();
        return { ...prev, exercises: { ...prev.exercises, [key]: fn(current) } };
      });
    };

    const loadWeek = async (week: number) => {
      const [plan, draft] = await Promise.all([
        readJson<Plan>(K.plan(week)),
        readJson<WeekDraft>(K.draft(week)),
      ]);
      return { plan, draft };
    };

    return {
      loadWeek,

      importPlan: async (next: Plan) => {
        const existingDraftRaw = await AsyncStorage.getItem(K.draft(next.week));

        // Computed and persisted here rather than inside a setWeeks updater.
        // Updaters must be pure — React is free to invoke them twice, which would
        // write to storage twice.
        const merged = Array.from(new Set([...weeksRef.current, next.week])).sort((a, b) => a - b);

        await AsyncStorage.multiSet([
          [K.plan(next.week), JSON.stringify(next)],
          [K.currentWeek, String(next.week)],
          [K.weeks, JSON.stringify(merged)],
        ]);

        setWeeks(merged);
        setPlan(next);
        // Re-importing a week you've already logged against keeps the log — losing
        // a session because the plan was re-pasted would be unforgivable.
        setDraft(existingDraftRaw ? JSON.parse(existingDraftRaw) : emptyWeekDraft(next.week));
      },

      switchToWeek: async (week: number) => {
        const loaded = await loadWeek(week);
        if (!loaded.plan) return;
        await AsyncStorage.setItem(K.currentWeek, String(week));
        setPlan(loaded.plan);
        setDraft(loaded.draft ?? emptyWeekDraft(week));
      },

      /**
       * Drops a week's plan and everything logged against it. If it was the active
       * week, fall back to the newest week left, or to the empty state.
       */
      deleteWeek: async (week: number) => {
        await AsyncStorage.multiRemove([K.plan(week), K.draft(week)]);

        const remaining = weeksRef.current.filter((w) => w !== week);
        await AsyncStorage.setItem(K.weeks, JSON.stringify(remaining));
        setWeeks(remaining);

        if (planRef.current?.week !== week) return;

        const fallback = remaining[remaining.length - 1];
        if (fallback == null) {
          await AsyncStorage.removeItem(K.currentWeek);
          setPlan(null);
          setDraft(null);
          return;
        }

        const loaded = await loadWeek(fallback);
        await AsyncStorage.setItem(K.currentWeek, String(fallback));
        setPlan(loaded.plan);
        setDraft(loaded.draft ?? emptyWeekDraft(fallback));
      },

      updateExercise: (day, i, patch) => mutateExercise(day, i, (d) => ({ ...d, ...patch })),

      // The first set stamps the clock — that's what recovers the order the day
      // was actually trained in. Later sets must not re-stamp it.
      logSet: (day, i, set) =>
        mutateExercise(day, i, (d) => ({
          ...d,
          sets: [...d.sets, set],
          firstLoggedAt: d.firstLoggedAt ?? Date.now(),
        })),

      updateSet: (day, i, setIndex, set) =>
        mutateExercise(day, i, (d) => ({
          ...d,
          sets: d.sets.map((s, n) => (n === setIndex ? set : s)),
        })),

      removeSet: (day, i, setIndex) =>
        mutateExercise(day, i, (d) => ({
          ...d,
          sets: d.sets.filter((_, n) => n !== setIndex),
        })),

      setDifficulty: (day, i, difficulty) => mutateExercise(day, i, (d) => ({ ...d, difficulty })),

      setWeekMeta: (patch) => setDraft((prev) => (prev ? { ...prev, ...patch } : prev)),
    };
  }, []);

  const state = useMemo<StoreState>(
    () => ({ ready, plan, draft, weeks }),
    [ready, plan, draft, weeks],
  );

  return (
    <ActionsContext.Provider value={actions}>
      <StateContext.Provider value={state}>{children}</StateContext.Provider>
    </ActionsContext.Provider>
  );
}

/** The data. Re-renders when it changes. */
export function useStore(): StoreState {
  const ctx = useContext(StateContext);
  if (!ctx) throw new Error('useStore must be used inside <StoreProvider>');
  return ctx;
}

/** The verbs. Stable for the life of the provider, so subscribing costs nothing. */
export function useStoreActions(): StoreActions {
  const ctx = useContext(ActionsContext);
  if (!ctx) throw new Error('useStoreActions must be used inside <StoreProvider>');
  return ctx;
}
