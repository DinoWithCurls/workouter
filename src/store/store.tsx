import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { Difficulty, LoggedSet, Plan } from '@/schema';
import {
  emptyExerciseDraft,
  emptyWeekDraft,
  ExerciseDraft,
  exerciseKey,
  WeekDraft,
} from './log';

const K = {
  plan: (week: number) => `workouter:plan:${week}`,
  draft: (week: number) => `workouter:draft:${week}`,
  weeks: 'workouter:weeks',
  currentWeek: 'workouter:currentWeek',
};

type StoreValue = {
  ready: boolean;
  /** null until a plan has been imported. */
  plan: Plan | null;
  draft: WeekDraft | null;
  weeks: number[];

  importPlan: (plan: Plan) => Promise<void>;
  loadWeek: (week: number) => Promise<{ plan: Plan | null; draft: WeekDraft | null }>;
  switchToWeek: (week: number) => Promise<void>;
  deleteWeek: (week: number) => Promise<void>;

  updateExercise: (
    dayNumber: number,
    exerciseIndex: number,
    patch: Partial<ExerciseDraft>,
  ) => void;
  logSet: (dayNumber: number, exerciseIndex: number, set: LoggedSet) => void;
  updateSet: (dayNumber: number, exerciseIndex: number, setIndex: number, set: LoggedSet) => void;
  removeSet: (dayNumber: number, exerciseIndex: number, setIndex: number) => void;
  setDifficulty: (dayNumber: number, exerciseIndex: number, d: Difficulty) => void;
  setWeekMeta: (patch: Partial<Pick<WeekDraft, 'bodyweightKg' | 'generalNotes'>>) => void;
};

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [draft, setDraft] = useState<WeekDraft | null>(null);
  const [weeks, setWeeks] = useState<number[]>([]);

  // Auto-save: every draft edit schedules a write. Debounced so that holding a
  // stepper doesn't hammer AsyncStorage, but short enough that closing the app
  // straight after a set can't lose it.
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    (async () => {
      const [weeksRaw, currentRaw] = await Promise.all([
        AsyncStorage.getItem(K.weeks),
        AsyncStorage.getItem(K.currentWeek),
      ]);

      const knownWeeks: number[] = weeksRaw ? JSON.parse(weeksRaw) : [];
      setWeeks(knownWeeks);

      const current = currentRaw ? Number(currentRaw) : knownWeeks[knownWeeks.length - 1];
      if (current != null && !Number.isNaN(current)) {
        const [planRaw, draftRaw] = await Promise.all([
          AsyncStorage.getItem(K.plan(current)),
          AsyncStorage.getItem(K.draft(current)),
        ]);
        if (planRaw) setPlan(JSON.parse(planRaw));
        setDraft(draftRaw ? JSON.parse(draftRaw) : emptyWeekDraft(current));
      }

      setReady(true);
    })();
  }, []);

  useEffect(() => {
    if (!draft) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      AsyncStorage.setItem(K.draft(draft.week), JSON.stringify(draft));
    }, 250);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [draft]);

  const importPlan = useCallback(async (next: Plan) => {
    const existingDraftRaw = await AsyncStorage.getItem(K.draft(next.week));

    await AsyncStorage.setItem(K.plan(next.week), JSON.stringify(next));
    await AsyncStorage.setItem(K.currentWeek, String(next.week));

    setWeeks((prev) => {
      const merged = Array.from(new Set([...prev, next.week])).sort((a, b) => a - b);
      AsyncStorage.setItem(K.weeks, JSON.stringify(merged));
      return merged;
    });

    setPlan(next);
    // Re-importing a week you've already logged against keeps the log — losing a
    // session because the plan was re-pasted would be unforgivable.
    setDraft(existingDraftRaw ? JSON.parse(existingDraftRaw) : emptyWeekDraft(next.week));
  }, []);

  const loadWeek = useCallback(async (week: number) => {
    const [planRaw, draftRaw] = await Promise.all([
      AsyncStorage.getItem(K.plan(week)),
      AsyncStorage.getItem(K.draft(week)),
    ]);
    return {
      plan: planRaw ? (JSON.parse(planRaw) as Plan) : null,
      draft: draftRaw ? (JSON.parse(draftRaw) as WeekDraft) : null,
    };
  }, []);

  const switchToWeek = useCallback(
    async (week: number) => {
      const loaded = await loadWeek(week);
      if (!loaded.plan) return;
      await AsyncStorage.setItem(K.currentWeek, String(week));
      setPlan(loaded.plan);
      setDraft(loaded.draft ?? emptyWeekDraft(week));
    },
    [loadWeek],
  );

  /**
   * Drops a week's plan and everything logged against it. Used to clear out a
   * test import. If it was the active week, fall back to the newest week left,
   * or to the empty state when nothing remains.
   */
  const deleteWeek = useCallback(
    async (week: number) => {
      await AsyncStorage.multiRemove([K.plan(week), K.draft(week)]);

      const remaining = weeks.filter((w) => w !== week);
      await AsyncStorage.setItem(K.weeks, JSON.stringify(remaining));
      setWeeks(remaining);

      if (plan?.week !== week) return;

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
    [weeks, plan, loadWeek],
  );

  const mutateExercise = useCallback(
    (dayNumber: number, exerciseIndex: number, fn: (d: ExerciseDraft) => ExerciseDraft) => {
      setDraft((prev) => {
        if (!prev) return prev;
        const key = exerciseKey(dayNumber, exerciseIndex);
        const current = prev.exercises[key] ?? emptyExerciseDraft();
        return { ...prev, exercises: { ...prev.exercises, [key]: fn(current) } };
      });
    },
    [],
  );

  const value = useMemo<StoreValue>(
    () => ({
      ready,
      plan,
      draft,
      weeks,
      importPlan,
      loadWeek,
      switchToWeek,
      deleteWeek,

      updateExercise: (day, i, patch) => mutateExercise(day, i, (d) => ({ ...d, ...patch })),

      logSet: (day, i, set) => mutateExercise(day, i, (d) => ({ ...d, sets: [...d.sets, set] })),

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
    }),
    [ready, plan, draft, weeks, importPlan, loadWeek, switchToWeek, deleteWeek, mutateExercise],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside <StoreProvider>');
  return ctx;
}
