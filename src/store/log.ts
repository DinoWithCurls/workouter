import { defaultImplementFor, ImplementId } from '@/data';
import {
  FEELINGS,
  type Feeling,
  LoggedSet,
  OUTCOMES,
  type Outcome,
  Plan,
  PlanDay,
  PlanExercise,
  WorkoutLog,
} from '@/schema';

/**
 * The in-progress log for one week. Exercises are keyed by their index within the
 * day rather than by patternId, because a day may repeat a pattern and the index is
 * what the UI renders.
 */
export type ExerciseDraft = {
  sets: LoggedSet[];
  /** Set by the lifter. Without it, an exercise is done once every planned set is in. */
  outcome?: Outcome;
  /**
   * When the first set landed, epoch ms. Stamped by `logSet`, never entered. It
   * recovers the order a day was actually trained in, which plan order does not
   * give, and asking the user to record it would not survive a real session.
   */
  firstLoggedAt?: number;
  /** When the latest set was logged, epoch ms; the rest timer counts from it. */
  restStartedAt?: number;
  difficulty?: Feeling;
  notes: string;
  /** The implement actually used this session; may differ from the plan's. */
  implement?: ImplementId;
  /** Which range-of-motion variant, for movements that have more than one. */
  romVariant?: string;
};

/**
 * An exercise done that the plan didn't ask for: something extra, or done instead of
 * a planned one whose machine was busy.
 */
export type OffPlanEntry = {
  /** Unique in the week. Its draft is filed under `${dayNumber}:${id}`. */
  id: string;
  patternId: string;
  implement?: ImplementId;
  /** The planned exercise this was done instead of, by its index in the day's plan. */
  insteadOf?: number;
  /** Where the weight wheel starts: the last load it was done at, when there was one. */
  startWeightKg?: number;
};

export type WeekDraft = {
  week: number;
  bodyweightKg?: number;
  generalNotes: string;
  /**
   * `${dayNumber}:${exerciseIndex}` for the plan's exercises, `${dayNumber}:${id}`
   * for off-plan ones -> draft
   */
  exercises: Record<string, ExerciseDraft>;
  /** Off-plan exercises by day number, in the order they were added. */
  offPlan?: Record<string, OffPlanEntry[]>;
};

/** Where an exercise's draft is filed: its index in the day's plan, or its off-plan id. */
export const exerciseKey = (dayNumber: number, ref: number | string) => `${dayNumber}:${ref}`;

export const emptyExerciseDraft = (): ExerciseDraft => ({
  sets: [],
  notes: '',
});

/**
 * The draft to render for an exercise nothing has been logged against yet. A shared
 * frozen value rather than a fresh object per render, which would change the card's
 * props every render and defeat its memo.
 */
const NO_DRAFT: ExerciseDraft = Object.freeze({
  sets: Object.freeze([] as LoggedSet[]) as LoggedSet[],
  notes: '',
});

export const emptyWeekDraft = (week: number): WeekDraft => ({
  week,
  generalNotes: '',
  exercises: {},
});

/**
 * A stored draft in the current shape. GymTracker, the app this one installs over,
 * saved a week with `completed: true` for done and "couldn't complete" as a
 * difficulty; both are outcomes here. That conversion reads GymTracker's storage and
 * can go once no phone starts on it. Anything else unknown is dropped rather than trusted.
 */
export function normalizeWeekDraft(raw: WeekDraft): WeekDraft {
  const exercises: WeekDraft['exercises'] = {};
  for (const [key, value] of Object.entries(raw.exercises ?? {})) {
    exercises[key] = normalizeExerciseDraft(value as GymTrackerExerciseDraft);
  }
  const offPlan: NonNullable<WeekDraft['offPlan']> = {};
  for (const [day, entries] of Object.entries(raw.offPlan ?? {})) {
    const kept = Array.isArray(entries)
      ? entries.filter((e) => typeof e?.id === 'string' && typeof e?.patternId === 'string')
      : [];
    if (kept.length > 0) offPlan[day] = kept;
  }
  const { offPlan: _, ...rest } = raw;
  return {
    ...rest,
    generalNotes: raw.generalNotes ?? '',
    exercises,
    ...(Object.keys(offPlan).length > 0 ? { offPlan } : {}),
  };
}

type GymTrackerExerciseDraft = Omit<ExerciseDraft, 'difficulty' | 'outcome'> & {
  difficulty?: string;
  outcome?: string;
  completed?: boolean;
};

function normalizeExerciseDraft(raw: GymTrackerExerciseDraft): ExerciseDraft {
  const { completed, difficulty, outcome, ...rest } = raw;
  const feeling = (FEELINGS as readonly string[]).includes(difficulty ?? '')
    ? (difficulty as Feeling)
    : undefined;
  const kept = (OUTCOMES as readonly string[]).includes(outcome ?? '')
    ? (outcome as Outcome)
    : difficulty === "couldn't complete"
      ? 'incomplete'
      : completed
        ? 'completed'
        : undefined;
  return {
    ...rest,
    sets: rest.sets ?? [],
    notes: rest.notes ?? '',
    ...(feeling ? { difficulty: feeling } : {}),
    ...(kept ? { outcome: kept } : {}),
  };
}

/* --------------------------------------------------------- draft migration */

type DraftRemap = { draft: WeekDraft; movedOffPlan: number };

/**
 * Moves a week's log from the plan it was recorded against onto a replacement.
 *
 * The draft is keyed by position (`${dayNumber}:${exerciseIndex}`). Keeping a log
 * across a re-import is right for a corrected load, but if the replacement moves,
 * swaps or reorders an exercise, sets would slide onto whatever now sits at that
 * index and the export would claim a lift that never happened, well-formed and
 * silent. So the log is carried across by movement: each entry goes to where its
 * `patternId` now sits on the same day.
 *
 * Matched by occurrence, not just id: a day may prescribe the same movement twice
 * (a heavy and a light exposure), and the nth occurrence in the old day maps to the
 * nth in the new one.
 *
 * Nothing logged is lost: an entry whose movement is gone from that day stays on the
 * day as an off-plan exercise, with its sets, notes and how it felt, and
 * `movedOffPlan` counts them. An entry with nothing in it (or only a skip) is dropped.
 */
export function remapDraftToPlan(previous: Plan, next: Plan, draft: WeekDraft): DraftRemap {
  /** Where each (day, patternId, occurrence) sits in a plan. */
  const positions = (plan: Plan) => {
    const map = new Map<string, number>();
    for (const day of plan.days) {
      const seen = new Map<string, number>();
      day.exercises.forEach((exercise, i) => {
        const n = seen.get(exercise.patternId) ?? 0;
        seen.set(exercise.patternId, n + 1);
        map.set(`${day.dayNumber}:${exercise.patternId}:${n}`, i);
      });
    }
    return map;
  };

  const destination = positions(next);
  // Off-plan drafts are filed by id, not position, so they carry across as they are.
  const offPlanKeys = new Set(
    Object.entries(draft.offPlan ?? {}).flatMap(([day, entries]) => entries.map((e) => exerciseKey(Number(day), e.id))),
  );
  const exercises: WeekDraft['exercises'] = Object.fromEntries(
    Object.entries(draft.exercises).filter(([k]) => offPlanKeys.has(k)),
  );
  const gone: { dayNumber: number; exercise: PlanExercise; entry: ExerciseDraft }[] = [];

  for (const day of previous.days) {
    const seen = new Map<string, number>();
    day.exercises.forEach((exercise, i) => {
      const n = seen.get(exercise.patternId) ?? 0;
      seen.set(exercise.patternId, n + 1);

      const entry = draft.exercises[exerciseKey(day.dayNumber, i)];
      if (!entry) return;

      const to = destination.get(`${day.dayNumber}:${exercise.patternId}:${n}`);
      if (to == null) {
        if (wasTrained(entry)) gone.push({ dayNumber: day.dayNumber, exercise, entry });
        return;
      }
      exercises[exerciseKey(day.dayNumber, to)] = entry;
    });
  }

  // What a swap was instead of follows its movement too; gone from the day, it is
  // plain off-plan work.
  const where = (plan: Plan, dayNumber: number, index: number) => {
    const day = plan.days.find((d) => d.dayNumber === dayNumber);
    const exercise = day?.exercises[index];
    if (!day || !exercise) return null;
    const n = day.exercises.slice(0, index).filter((e) => e.patternId === exercise.patternId).length;
    return `${dayNumber}:${exercise.patternId}:${n}`;
  };
  const offPlan = draft.offPlan
    ? Object.fromEntries(
        Object.entries(draft.offPlan).map(([day, entries]) => [
          day,
          entries.map((e) => {
            if (e.insteadOf == null) return e;
            const from = where(previous, Number(day), e.insteadOf);
            const to = from == null ? undefined : destination.get(from);
            const { insteadOf: _, ...rest } = e;
            return to == null ? rest : { ...rest, insteadOf: to };
          }),
        ]),
      )
    : undefined;

  let moved: WeekDraft = { ...draft, exercises, ...(offPlan ? { offPlan } : {}) };
  for (const { dayNumber, exercise, entry } of gone) {
    const id = nextOffPlanId(moved.offPlan);
    const implement = entry.implement ?? exercise.implement;
    const startWeightKg = entry.sets.at(-1)?.weightKg;
    moved = addOffPlan(moved, dayNumber, {
      patternId: exercise.patternId,
      ...(implement ? { implement } : {}),
      ...(startWeightKg ? { startWeightKg } : {}),
    });
    moved.exercises[exerciseKey(dayNumber, id)] = entry;
  }

  return { draft: moved, movedOffPlan: gone.length };
}

/** Something was done: sets, a note, how it felt, or an outcome. A bare skip says nothing was. */
const wasTrained = (d: ExerciseDraft) => hasAnyData(d.outcome === 'skipped' ? { ...d, outcome: undefined } : d);

/* ----------------------------------------------------------- a day's items */

/**
 * One exercise on a day as the screens show it: the plan's exercises first, then the
 * ones added off-plan, in the order they were added.
 */
export type DayItem = {
  /** Its place on the day, which Logging and the rows go by. */
  index: number;
  /** What its draft is filed under: `exerciseKey(dayNumber, ref)`. */
  ref: number | string;
  /** For an off-plan exercise, one made up from the entry: no target, no planned sets. */
  exercise: PlanExercise;
  offPlan?: OffPlanEntry;
  /** A planned exercise swapped out: the index of the item done instead. */
  swappedTo?: number;
};

/** How many reps (or minutes, for cardio) an off-plan exercise's wheel starts at. */
const OFF_PLAN_REPS = '10';
const OFF_PLAN_MINUTES = '20 min';

/**
 * An off-plan entry as an exercise the rules can read. `targetSets` 0 is what makes
 * it off-plan to them: no target, no extra sets, nothing to differ from.
 */
export function offPlanExercise(entry: OffPlanEntry): PlanExercise {
  const implement = entry.implement ?? defaultImplementFor(entry.patternId);
  return {
    patternId: entry.patternId,
    targetSets: 0,
    targetReps: implement === 'cardio' ? OFF_PLAN_MINUTES : OFF_PLAN_REPS,
    targetWeightKg: entry.startWeightKg ?? null,
    restSeconds: 0,
    notes: '',
    ...(entry.implement ? { implement: entry.implement } : {}),
  };
}

export const offPlanOf = (draft: WeekDraft, dayNumber: number): OffPlanEntry[] =>
  draft.offPlan?.[String(dayNumber)] ?? [];

export function dayItems(day: PlanDay, draft: WeekDraft): DayItem[] {
  const planned = day.exercises.length;
  const extra = offPlanOf(draft, day.dayNumber).map(
    (entry, j): DayItem => ({ index: planned + j, ref: entry.id, exercise: offPlanExercise(entry), offPlan: entry }),
  );
  const swaps = new Map<number, number>();
  for (const item of extra) {
    const i = item.offPlan?.insteadOf;
    if (i != null && i < planned && !swaps.has(i)) swaps.set(i, item.index);
  }
  const own = day.exercises.map(
    (exercise, i): DayItem => ({ index: i, ref: i, exercise, ...(swaps.has(i) ? { swappedTo: swaps.get(i) } : {}) }),
  );
  return [...own, ...extra];
}

/** The items that count: everything but a planned exercise swapped out. */
export const realItems = (items: DayItem[]) => items.filter((it) => it.swappedTo == null);

export const itemDraft = (dayNumber: number, item: DayItem, draft: WeekDraft) =>
  draft.exercises[exerciseKey(dayNumber, item.ref)] ?? NO_DRAFT;

/** Done, as everything else counts it. A swapped-out exercise is done: something replaced it. */
export const isItemDone = (dayNumber: number, item: DayItem, draft: WeekDraft) =>
  item.swappedTo != null || isExerciseComplete(item.exercise, itemDraft(dayNumber, item, draft));

/** A planned exercise can be swapped out until a set of it is in. */
export const canSwap = (item: DayItem, d: ExerciseDraft) =>
  item.offPlan == null && item.swappedTo == null && d.sets.length === 0;

/** An off-plan exercise can be taken off the day until a set of it is in. */
export const canRemove = (item: DayItem, d: ExerciseDraft) => item.offPlan != null && d.sets.length === 0;

/** An id no off-plan exercise in the week has, so a new one's draft never collides with another's. */
const nextOffPlanId = (offPlan: WeekDraft['offPlan']) => {
  const used = Object.values(offPlan ?? {})
    .flat()
    .map((e) => Number(e.id.replace(/^x/, '')))
    .filter((n) => Number.isFinite(n));
  return `x${Math.max(0, ...used) + 1}`;
};

/** Adds an off-plan exercise to the end of a day. */
export function addOffPlan(draft: WeekDraft, dayNumber: number, entry: Omit<OffPlanEntry, 'id'>): WeekDraft {
  const id = nextOffPlanId(draft.offPlan);
  const day = String(dayNumber);
  return { ...draft, offPlan: { ...draft.offPlan, [day]: [...offPlanOf(draft, dayNumber), { ...entry, id }] } };
}

/**
 * Takes an off-plan exercise off the day, and with it any swap it stood for. Refused
 * once a set of it is in: nothing logged is removed this way.
 */
export function removeOffPlan(draft: WeekDraft, dayNumber: number, id: string): WeekDraft {
  const key = exerciseKey(dayNumber, id);
  if ((draft.exercises[key]?.sets.length ?? 0) > 0) return draft;
  const left = offPlanOf(draft, dayNumber).filter((e) => e.id !== id);
  const { [String(dayNumber)]: _, ...otherDays } = draft.offPlan ?? {};
  const { [key]: __, ...exercises } = draft.exercises;
  const offPlan = left.length > 0 ? { ...otherDays, [String(dayNumber)]: left } : otherDays;
  return { ...draft, exercises, offPlan };
}

/* ------------------------------------------------------------- targets */

/**
 * `targetReps` is free text: "12-15", "15", "45s" for a timed hold. Returns the
 * number to prefill a rep field with (the top of a range), or null when the target
 * is not rep-shaped.
 */
export function parseTargetReps(targetReps: string): number | null {
  const numbers = targetReps.match(/\d+/g);
  if (!numbers || numbers.length === 0) return null;
  return Number(numbers[numbers.length - 1]);
}

/**
 * Done: every planned set is in, or the lifter said how it ended. An off-plan
 * exercise has no planned sets, so it is done once one set is in.
 */
export function isExerciseComplete(exercise: PlanExercise, draft: ExerciseDraft): boolean {
  if (draft.outcome != null) return true;
  return exercise.targetSets > 0 ? draft.sets.length >= exercise.targetSets : draft.sets.length > 0;
}

/**
 * A day is done when every exercise in it is done, by the same definition the rest
 * of the app uses (`isExerciseComplete`: an outcome or every planned set logged), so
 * the exercise rows, the day tiles and `initialDayNumber` agree.
 */
export function isDayComplete(plan: Plan, draft: WeekDraft, dayNumber: number): boolean {
  const day = plan.days.find((d) => d.dayNumber === dayNumber);
  if (!day || day.exercises.length === 0) return false;
  return dayItems(day, draft).every((item) => isItemDone(dayNumber, item, draft));
}

/**
 * What ending a day now makes of what is not done. A planned exercise keeps its sets as
 * "couldn't finish", or is skipped when it has none. An off-plan one with no set is
 * only left out: it was added and never started.
 */
type Unfinished = { incomplete: DayItem[]; skipped: DayItem[]; unstarted: DayItem[] };

export function unfinished(day: PlanDay, draft: WeekDraft): Unfinished {
  const open = dayItems(day, draft).filter((item) => !isItemDone(day.dayNumber, item, draft));
  const planned = open.filter((item) => item.offPlan == null);
  const hasSets = (item: DayItem) => itemDraft(day.dayNumber, item, draft).sets.length > 0;
  return {
    incomplete: planned.filter(hasSets),
    skipped: planned.filter((item) => !hasSets(item)),
    unstarted: open.filter((item) => item.offPlan != null),
  };
}

/** The day as it is once the lifter ends it here: every planned exercise not done gets its outcome. */
export function endDay(day: PlanDay, draft: WeekDraft): WeekDraft {
  const { incomplete, skipped } = unfinished(day, draft);
  const exercises = { ...draft.exercises };
  const mark = (items: DayItem[], outcome: Outcome) => {
    for (const item of items) {
      const key = exerciseKey(day.dayNumber, item.ref);
      exercises[key] = { ...(exercises[key] ?? emptyExerciseDraft()), outcome };
    }
  };
  mark(incomplete, 'incomplete');
  mark(skipped, 'skipped');
  return { ...draft, exercises };
}

/* -------------------------------------------------------------- log export */

export const hasAnyData = (d: ExerciseDraft) =>
  d.sets.length > 0 || d.outcome != null || !!d.difficulty || d.notes.trim() !== '';

/** Sets logged in the draft: on one day, or across the week. Off-plan sets count, as they do on Week. */
export const setsLogged = (draft: WeekDraft, day?: number): number =>
  Object.entries(draft.exercises).reduce(
    (n, [key, d]) => (day == null || key.startsWith(`${day}:`) ? n + d.sets.length : n),
    0,
  );

type MissingDifficulty = { dayNumber: number; exerciseIndex: number; patternId: string };

/**
 * Any exercise with at least one logged set but no "how did it feel" rating.
 * `difficulty` drives progression more than the raw numbers do, so a set logged
 * without it cannot be acted on; Week and Export both ask for it.
 */
export function findMissingDifficulty(plan: Plan, draft: WeekDraft): MissingDifficulty[] {
  const missing: MissingDifficulty[] = [];
  for (const day of plan.days) {
    for (const item of dayItems(day, draft)) {
      const d = itemDraft(day.dayNumber, item, draft);
      if (d.sets.length > 0 && !d.difficulty) {
        missing.push({ dayNumber: day.dayNumber, exerciseIndex: item.index, patternId: item.exercise.patternId });
      }
    }
  }
  return missing;
}

/**
 * Today in the local timezone. Not `toISOString()`, which is UTC: at +05:30 every
 * export before 05:30 local would be stamped with yesterday's date.
 */
export const todayISO = () => {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
};

/**
 * Rank by when the first set landed, 1-based, keyed by position in `drafts`.
 * Exercises with no logged set have no time and get no rank. The list stays in
 * plan order; the rank carries "actually trained third".
 */
export function performedRanks(drafts: ExerciseDraft[]): Map<number, number> {
  const rank = new Map<number, number>();
  drafts
    .map((d, index) => ({ index, at: d.firstLoggedAt }))
    .filter((e): e is { index: number; at: number } => e.at != null)
    // Keyed by position, not timestamp: two exercises can share a millisecond and
    // would collapse onto one rank.
    .sort((a, b) => a.at - b.at)
    .forEach((e, i) => rank.set(e.index, i + 1));
  return rank;
}

/**
 * Builds the Log JSON to hand back to the planner.
 *
 * Partial weeks are expected. A skipped day is omitted rather than emitted empty:
 * a missing day means skipped, while an empty day would read as "showed up and did
 * nothing".
 */
export function buildLogJson(
  plan: Plan,
  draft: WeekDraft,
  loggedAt: string = todayISO(),
): WorkoutLog {
  const days = plan.days
    .map((day) => {
      const kept = dayItems(day, draft)
        .map((item) => ({ item, draft: draft.exercises[exerciseKey(day.dayNumber, item.ref)] }))
        .filter((e): e is { item: DayItem; draft: ExerciseDraft } => e.draft != null && hasAnyData(e.draft));

      const rank = performedRanks(kept.map((e) => e.draft));

      const exercises = kept.map(({ item, draft: d }, index) => ({
          patternId: item.exercise.patternId,
          setsLogged: d.sets,
          // What was asked for, alongside what happened, so the planner can compare.
          // Off-plan work had no target, and says so instead.
          ...(item.offPlan
            ? { unplanned: true }
            : {
                targetSets: item.exercise.targetSets,
                targetReps: item.exercise.targetReps,
                targetWeightKg: item.exercise.targetWeightKg,
              }),
          // The API and the planner read a missing outcome from `completed`, so a row with
          // no outcome says what the server send derives for it: a planned exercise is
          // done once every target set is in, an off-plan one once any set is.
          completed:
            d.outcome === 'completed' ||
            (d.outcome == null && (item.offPlan ? d.sets.length > 0 : d.sets.length >= item.exercise.targetSets)),
          // Makes `completed: true` with no sets explicit, so it is not read as a
          // finished lift that produced no numbers.
          ...(d.outcome === 'completed' && d.sets.length === 0 ? { completedWithoutSets: true } : {}),
          ...(rank.has(index) ? { performedOrder: rank.get(index) } : {}),
          // The exported log carries "couldn't complete" as a difficulty, as it always has.
          ...(d.difficulty
            ? { difficulty: d.difficulty }
            : d.outcome === 'incomplete'
              ? { difficulty: "couldn't complete" as const }
              : {}),
          ...(d.notes.trim() ? { notes: d.notes.trim() } : {}),
          // An off-plan exercise keeps what it was picked on in its entry; a change on Logging is in the draft.
          ...((d.implement ?? item.offPlan?.implement) ? { implement: d.implement ?? item.offPlan?.implement } : {}),
          ...(d.romVariant ? { romVariant: d.romVariant } : {}),
        }));

      return { dayNumber: day.dayNumber, exercises };
    })
    .filter((day) => day.exercises.length > 0);

  return {
    week: plan.week,
    loggedAt,
    ...(draft.bodyweightKg != null ? { bodyweightKg: draft.bodyweightKg } : {}),
    days,
    ...(draft.generalNotes.trim() ? { generalNotes: draft.generalNotes.trim() } : {}),
  };
}
