import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { LoggedSet, Plan } from '@/schema';
import {
  addOffPlan,
  emptyExerciseDraft,
  emptyWeekDraft,
  endDay,
  ExerciseDraft,
  exerciseKey,
  normalizeWeekDraft,
  type OffPlanEntry,
  remapDraftToPlan,
  removeOffPlan,
  WeekDraft,
} from './log';

const K = {
  plan: (week: number) => `workouter:plan:${week}`,
  draft: (week: number) => `workouter:draft:${week}`,
  weeks: 'workouter:weeks',
  currentWeek: 'workouter:currentWeek',
  unsent: 'workouter:unsent',
  completed: 'workouter:completed',
};

/**
 * Reads a stored value, treating anything unreadable as absent. Storage is not a
 * trusted input: a write interrupted by the OS leaves a truncated string, and a
 * `JSON.parse` throw would reject hydration and leave `ready` false forever, so the
 * splash screen (held until `ready`) would never lift. `ErrorBoundary` cannot catch
 * an async rejection. Losing one unreadable value costs a week at worst; never
 * finishing launch costs everything.
 */
async function readJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

/** A stored week's log, in the current shape whatever shape it was saved in. */
async function readDraft(key: string): Promise<WeekDraft | null> {
  const stored = await readJson<WeekDraft>(key);
  return stored && typeof stored === 'object' ? normalizeWeekDraft(stored) : null;
}

/**
 * The list of weeks that exist, read from storage rather than React state. Storage
 * is the canonical copy and reading it back cannot lag: two imports in the same tick
 * would otherwise read the same stale list and the second would overwrite the first,
 * orphaning a plan on disk. Shape-checked because callers index and sort this list.
 */
async function readWeeks(key: string): Promise<number[]> {
  const stored = await readJson<number[]>(key);
  return Array.isArray(stored) ? stored.filter((w): w is number => typeof w === 'number') : [];
}

/**
 * A week's log as it is on the phone's storage, read back: what a restart would find.
 * Null only when there is none. Unlike launch, a failure to read rejects: the caller
 * is about to say what is safe, and unreadable is not the same as empty.
 */
export async function readStoredDraft(week: number): Promise<WeekDraft | null> {
  const raw = await AsyncStorage.getItem(K.draft(week));
  return raw ? normalizeWeekDraft(JSON.parse(raw)) : null;
}

export type StoreState = {
  ready: boolean;
  /** null until a plan has been imported. */
  plan: Plan | null;
  draft: WeekDraft | null;
  weeks: number[];
  /**
   * Days edited here that the server has not confirmed yet, by `${week}:${day}`,
   * with a count that moves on every edit. Kept on disk, so a day the server never
   * got is sent again after a restart. Only a day logged here is ever sent, never
   * one that was read in from the server.
   */
  unsent: Record<string, number>;
  /**
   * Days completed, by `${week}:${day}`: by the lifter here, or read in from a server log
   * for a day this phone had no data for. Kept on disk. A day is completed by these
   * and nothing else, and only a completed day is sent as it is edited.
   */
  completed: string[];
};

export type StoreActions = {
  importPlan: (plan: Plan) => Promise<void>;

  // `ref` is where the exercise's draft is filed: its index in the plan, or its off-plan id.
  updateExercise: (dayNumber: number, ref: number | string, patch: Partial<ExerciseDraft>) => void;
  logSet: (dayNumber: number, ref: number | string, set: LoggedSet) => void;
  updateSet: (dayNumber: number, ref: number | string, setIndex: number, set: LoggedSet) => void;
  removeSet: (dayNumber: number, ref: number | string, setIndex: number) => void;
  /** Adds an exercise the plan didn't ask for to the end of a day. */
  addOffPlan: (dayNumber: number, entry: Omit<OffPlanEntry, 'id'>) => void;
  /** Takes an off-plan exercise with no sets off the day. */
  removeOffPlan: (dayNumber: number, id: string) => void;
  setWeekMeta: (patch: Partial<Pick<WeekDraft, 'bodyweightKg' | 'generalNotes'>>) => void;
  /**
   * Adds the server's log for exercises this phone has no entry for, and its off-plan
   * exercises for a day this phone added none to. Local entries win.
   */
  fillDraft: (week: number, day: number, fill: { exercises: WeekDraft['exercises']; offPlan: OffPlanEntry[] }) => void;
  /**
   * Ends a day: every planned exercise not done gets its outcome, and the day is
   * completed and unsent, so it goes to the server at once. Completing twice is one.
   */
  completeDay: (dayNumber: number) => void;
  /** Counts a day as completed without touching its outcomes or marking it unsent. */
  markCompleted: (week: number, day: number) => void;
  /** The server has a day as it was at `count` edits; a later edit keeps it unsent. */
  markSent: (key: string, count: number) => void;
  /**
   * Writes the week's log to storage now, instead of after the auto-save's pause, and
   * returns what it wrote, or null when there is no log. A failed write rejects: the
   * caller must not say a log is safe when it could not be written.
   */
  flushDraft: () => Promise<WeekDraft | null>;
};

/**
 * State and actions are separate contexts because they change at different rates.
 * Actions never change while the draft changes on every stepper tap, so a component
 * that only calls actions never re-renders when the draft moves.
 */
const StateContext = createContext<StoreState | null>(null);
const ActionsContext = createContext<StoreActions | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [draft, setDraft] = useState<WeekDraft | null>(null);
  const [weeks, setWeeks] = useState<number[]>([]);
  const [unsent, setUnsent] = useState<Record<string, number>>({});
  const [completed, setCompleted] = useState<string[]>([]);

  // Read by the actions, which are created once.
  const week = useRef<number | null>(null);
  useEffect(() => {
    week.current = draft?.week ?? null;
  }, [draft?.week]);
  const planned = useRef<Plan | null>(null);
  useEffect(() => {
    planned.current = plan;
  }, [plan]);
  const current = useRef<WeekDraft | null>(null);
  useEffect(() => {
    current.current = draft;
  }, [draft]);
  // Written the moment a day is completed, so a second press before the next render finds it.
  const finished = useRef<string[]>([]);

  // The actions close over nothing that changes, so their identity is stable. What
  // they need to read (which weeks exist, which is current) comes from storage,
  // which is canonical and never stale.

  useEffect(() => {
    (async () => {
      try {
        const [knownWeeks, currentRaw, storedUnsent, storedCompleted] = await Promise.all([
          readWeeks(K.weeks),
          AsyncStorage.getItem(K.currentWeek),
          readJson<Record<string, number>>(K.unsent),
          readJson<string[]>(K.completed),
        ]);

        setWeeks(knownWeeks);
        if (storedUnsent && typeof storedUnsent === 'object') setUnsent(storedUnsent);
        if (Array.isArray(storedCompleted)) {
          finished.current = storedCompleted.filter((k): k is string => typeof k === 'string');
          setCompleted(finished.current);
        }

        const current = currentRaw ? Number(currentRaw) : knownWeeks[knownWeeks.length - 1];
        if (current != null && !Number.isNaN(current)) {
          const [storedPlan, storedDraft] = await Promise.all([
            readJson<Plan>(K.plan(current)),
            readDraft(K.draft(current)),
          ]);
          if (storedPlan) setPlan(storedPlan);
          setDraft(storedDraft ?? emptyWeekDraft(current));
        }
      } finally {
        // Launch finishes whatever happened above (see `readJson`); `finally` makes
        // that the guarantee rather than the happy path.
        setReady(true);
      }
    })();
  }, []);

  // Written as it changes, once launch has read the stored copy.
  useEffect(() => {
    if (ready) AsyncStorage.setItem(K.unsent, JSON.stringify(unsent));
  }, [ready, unsent]);
  useEffect(() => {
    if (ready) AsyncStorage.setItem(K.completed, JSON.stringify(completed));
  }, [ready, completed]);

  // Auto-save. Debounced so holding a stepper doesn't hammer AsyncStorage, but
  // short enough that closing the app straight after a set can't lose it. Timers stop
  // while the app is in the background, where Android may kill it: leaving writes the
  // draft at once, and so does any change made after (a note saved on the way out).
  const away = useRef(false);
  useEffect(() => {
    if (!draft) return;
    const write = () => AsyncStorage.setItem(K.draft(draft.week), JSON.stringify(draft));
    if (away.current) {
      write();
      return;
    }
    const timer = setTimeout(write, 250);
    return () => clearTimeout(timer);
  }, [draft]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      away.current = s !== 'active';
      const now = current.current;
      if (away.current && now) AsyncStorage.setItem(K.draft(now.week), JSON.stringify(now));
    });
    return () => sub.remove();
  }, []);

  const actions = useMemo<StoreActions>(() => {
    const touch = (dayNumber: number) => {
      if (week.current != null) {
        const k = `${week.current}:${dayNumber}`;
        setUnsent((u) => ({ ...u, [k]: (u[k] ?? 0) + 1 }));
      }
    };

    const mutateExercise = (
      dayNumber: number,
      ref: number | string,
      fn: (d: ExerciseDraft) => ExerciseDraft,
    ) => {
      touch(dayNumber);
      setDraft((prev) => {
        if (!prev) return prev;
        const key = exerciseKey(dayNumber, ref);
        const current = prev.exercises[key] ?? emptyExerciseDraft();
        return { ...prev, exercises: { ...prev.exercises, [key]: fn(current) } };
      });
    };

    const loadWeek = async (week: number) => {
      const [plan, draft] = await Promise.all([
        readJson<Plan>(K.plan(week)),
        readDraft(K.draft(week)),
      ]);
      return { plan, draft };
    };

    return {
      importPlan: async (next: Plan) => {
        const { plan: previous, draft: existing } = await loadWeek(next.week);

        /**
         * Carry an existing log across by movement, not position: the draft is keyed
         * by index, so a replacement that reorders or swaps an exercise would slide
         * logged sets onto whatever took that slot. `remapDraftToPlan` re-homes them by
         * `patternId` and drops those whose movement is gone from that day.
         */
        const carried =
          existing && previous ? remapDraftToPlan(previous, next, existing).draft : existing;

        // Computed and persisted here, not inside a setWeeks updater: updaters must be
        // pure, and React may invoke them twice.
        const merged = Array.from(new Set([...(await readWeeks(K.weeks)), next.week])).sort(
          (a, b) => a - b,
        );

        const draft = carried ?? emptyWeekDraft(next.week);

        await AsyncStorage.multiSet([
          [K.plan(next.week), JSON.stringify(next)],
          [K.currentWeek, String(next.week)],
          [K.weeks, JSON.stringify(merged)],
          // Written, not just held: a crash before the next debounced save would
          // otherwise restore the old index-keyed draft and its misattribution.
          [K.draft(next.week), JSON.stringify(draft)],
        ]);

        setWeeks(merged);
        setPlan(next);
        // Re-importing a logged week keeps the log.
        setDraft(draft);
      },

      updateExercise: (day, i, patch) => mutateExercise(day, i, (d) => ({ ...d, ...patch })),

      // The first set stamps the clock, which recovers the order the day was trained
      // in; later sets must not re-stamp it. Every set restarts the rest timer.
      logSet: (day, i, set) =>
        mutateExercise(day, i, (d) => {
          const now = Date.now();
          return {
            ...d,
            sets: [...d.sets, set],
            firstLoggedAt: d.firstLoggedAt ?? now,
            restStartedAt: now,
          };
        }),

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

      addOffPlan: (day, entry) => {
        touch(day);
        setDraft((prev) => (prev ? addOffPlan(prev, day, entry) : prev));
      },

      removeOffPlan: (day, id) => {
        touch(day);
        setDraft((prev) => (prev ? removeOffPlan(prev, day, id) : prev));
      },

      setWeekMeta: (patch) => setDraft((prev) => (prev ? { ...prev, ...patch } : prev)),

      completeDay: (dayNumber) => {
        const key = `${week.current}:${dayNumber}`;
        if (week.current == null || finished.current.includes(key)) return;
        finished.current = [...finished.current, key];
        setCompleted(finished.current);
        touch(dayNumber);
        const day = planned.current?.days.find((d) => d.dayNumber === dayNumber);
        if (day) setDraft((prev) => (prev ? endDay(day, prev) : prev));
      },

      markCompleted: (w, day) => {
        const key = `${w}:${day}`;
        if (finished.current.includes(key)) return;
        finished.current = [...finished.current, key];
        setCompleted(finished.current);
      },

      markSent: (key, count) =>
        setUnsent((u) => {
          if (u[key] !== count) return u;
          const { [key]: _, ...rest } = u;
          return rest;
        }),

      flushDraft: async () => {
        const now = current.current;
        if (!now) return null;
        await AsyncStorage.setItem(K.draft(now.week), JSON.stringify(now));
        return now;
      },

      fillDraft: (w, day, fill) =>
        setDraft((prev) => {
          if (!prev || prev.week !== w) return prev;
          // A day this phone added off-plan work to keeps its own; the server's ids
          // would otherwise sit beside the phone's for the same exercises.
          const ownOffPlan = (prev.offPlan?.[String(day)] ?? []).length > 0;
          const offPlan = ownOffPlan || fill.offPlan.length === 0 ? [] : fill.offPlan;
          const skip = new Set(offPlan.length === 0 ? fill.offPlan.map((e) => exerciseKey(day, e.id)) : []);
          const missing = Object.entries(fill.exercises).filter(([k]) => !(k in prev.exercises) && !skip.has(k));
          if (missing.length === 0 && offPlan.length === 0) return prev;
          return {
            ...prev,
            exercises: { ...prev.exercises, ...Object.fromEntries(missing) },
            ...(offPlan.length > 0 ? { offPlan: { ...prev.offPlan, [String(day)]: offPlan } } : {}),
          };
        }),
    };
  }, []);

  const state = useMemo<StoreState>(
    () => ({ ready, plan, draft, weeks, unsent, completed }),
    [ready, plan, draft, weeks, unsent, completed],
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
