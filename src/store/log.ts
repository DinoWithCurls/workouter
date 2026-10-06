import { ImplementId } from '@/data';
import {
  Difficulty,
  LoggedSet,
  Plan,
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
  completed: boolean;
  /**
   * When the first set landed, epoch ms. Stamped by `logSet`, never entered. It
   * recovers the order a day was actually trained in, which plan order does not
   * give, and asking the user to record it would not survive a real session.
   */
  firstLoggedAt?: number;
  difficulty?: Difficulty;
  notes: string;
  /** The implement actually used this session; may differ from the plan's. */
  implement?: ImplementId;
  /** Which range-of-motion variant, for movements that have more than one. */
  romVariant?: string;
};

export type WeekDraft = {
  week: number;
  bodyweightKg?: number;
  generalNotes: string;
  /** `${dayNumber}:${exerciseIndex}` -> draft */
  exercises: Record<string, ExerciseDraft>;
};

export const exerciseKey = (dayNumber: number, exerciseIndex: number) =>
  `${dayNumber}:${exerciseIndex}`;

export const emptyExerciseDraft = (): ExerciseDraft => ({
  sets: [],
  completed: false,
  notes: '',
});

/**
 * The draft to render for an exercise nothing has been logged against yet. A shared
 * frozen value rather than a fresh object per render, which would change the card's
 * props every render and defeat its memo.
 */
export const NO_DRAFT: ExerciseDraft = Object.freeze({
  sets: Object.freeze([] as LoggedSet[]) as LoggedSet[],
  completed: false,
  notes: '',
});

export const emptyWeekDraft = (week: number): WeekDraft => ({
  week,
  generalNotes: '',
  exercises: {},
});

/* --------------------------------------------------------- draft migration */

export type DraftRemap = { draft: WeekDraft; dropped: number };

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
 * Entries whose movement is gone from that day are dropped, and `dropped` counts
 * them so the caller can say so.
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
  const exercises: WeekDraft['exercises'] = {};
  let dropped = 0;

  for (const day of previous.days) {
    const seen = new Map<string, number>();
    day.exercises.forEach((exercise, i) => {
      const n = seen.get(exercise.patternId) ?? 0;
      seen.set(exercise.patternId, n + 1);

      const entry = draft.exercises[exerciseKey(day.dayNumber, i)];
      if (!entry) return;

      const to = destination.get(`${day.dayNumber}:${exercise.patternId}:${n}`);
      if (to == null) {
        if (hasAnyData(entry)) dropped++;
        return;
      }
      exercises[exerciseKey(day.dayNumber, to)] = entry;
    });
  }

  return { draft: { ...draft, exercises }, dropped };
}

/* ------------------------------------------------------- prefill / baseline */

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

export type SetRow = {
  weightKg: number;
  reps: number;
  /** false = a prefilled expectation, not yet real data. */
  logged: boolean;
};

/**
 * How many rows an exercise shows before more are requested: one per planned set,
 * and never fewer than the sets logged.
 */
export const baseRowCount = (exercise: PlanExercise, logged: LoggedSet[]) =>
  Math.max(exercise.targetSets, logged.length);

/**
 * The rows shown under an exercise.
 *
 * Rows start prefilled from the plan's target. Once a set is logged at anything
 * other than the target, it becomes the baseline and the remaining unlogged rows
 * re-prefill to it; the plan's target stays visible as a reference only.
 *
 * `extraRows` are rows requested beyond the plan. They are empty rows, not logged
 * sets: prefilled and unlogged like a planned row not yet done, and real only once
 * ✓ is tapped. Without this, "+ Add set" would have to log a set that never
 * happened.
 */
export function setRowsFor(
  exercise: PlanExercise,
  logged: LoggedSet[],
  extraRows = 0,
): SetRow[] {
  const targetWeight = exercise.targetWeightKg ?? 0;
  const targetReps = parseTargetReps(exercise.targetReps) ?? 0;

  const baseline: LoggedSet =
    logged.length > 0
      ? logged[logged.length - 1]
      : { weightKg: targetWeight, reps: targetReps };

  const rowCount = baseRowCount(exercise, logged) + Math.max(0, extraRows);
  const rows: SetRow[] = [];

  for (let i = 0; i < rowCount; i++) {
    if (i < logged.length) {
      rows.push({ ...logged[i], logged: true });
    } else {
      rows.push({ ...baseline, logged: false });
    }
  }

  return rows;
}

/** True once every set the plan asked for has actually been logged. */
export function isExerciseComplete(exercise: PlanExercise, draft: ExerciseDraft): boolean {
  return draft.completed || draft.sets.length >= exercise.targetSets;
}

/**
 * A day is done when every exercise in it is done, by the same definition the rest
 * of the app uses (`isExerciseComplete`: the flag or every planned set logged), so
 * the ticks on the exercise rows, the day chip and `initialDayNumber` agree. The
 * explicit MARK COMPLETED tap remains for an exercise done without numbers (the
 * `completedWithoutSets` case).
 */
export function isDayComplete(plan: Plan, draft: WeekDraft, dayNumber: number): boolean {
  const day = plan.days.find((d) => d.dayNumber === dayNumber);
  if (!day || day.exercises.length === 0) return false;

  return day.exercises.every((exercise, i) => {
    const d = draft.exercises[exerciseKey(dayNumber, i)];
    return d ? isExerciseComplete(exercise, d) : false;
  });
}

/* -------------------------------------------------------------- log export */

export const hasAnyData = (d: ExerciseDraft) =>
  d.sets.length > 0 || d.completed || !!d.difficulty || d.notes.trim() !== '';

export type MissingDifficulty = { dayNumber: number; exerciseIndex: number; patternId: string };

/**
 * Any exercise with at least one logged set but no "how did it feel" rating.
 * `difficulty` drives progression more than the raw numbers do, so a set logged
 * without it cannot be acted on; the export gate checks this.
 */
export function findMissingDifficulty(plan: Plan, draft: WeekDraft): MissingDifficulty[] {
  const missing: MissingDifficulty[] = [];
  for (const day of plan.days) {
    day.exercises.forEach((exercise, i) => {
      const d = draft.exercises[exerciseKey(day.dayNumber, i)];
      if (d && d.sets.length > 0 && !d.difficulty) {
        missing.push({ dayNumber: day.dayNumber, exerciseIndex: i, patternId: exercise.patternId });
      }
    });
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
      const kept = day.exercises
        .map((exercise, i) => ({ exercise, draft: draft.exercises[exerciseKey(day.dayNumber, i)] }))
        .filter((e): e is { exercise: PlanExercise; draft: ExerciseDraft } =>
          e.draft != null && hasAnyData(e.draft),
        );

      const rank = performedRanks(kept.map((e) => e.draft));

      const exercises = kept.map(({ exercise, draft: d }, index) => ({
          patternId: exercise.patternId,
          setsLogged: d.sets,
          // What was asked for, alongside what happened, so the planner can compare.
          targetSets: exercise.targetSets,
          targetReps: exercise.targetReps,
          targetWeightKg: exercise.targetWeightKg,
          completed: d.completed,
          // Makes `completed: true` with no sets explicit, so it is not read as a
          // finished lift that produced no numbers.
          ...(d.completed && d.sets.length === 0 ? { completedWithoutSets: true } : {}),
          ...(rank.has(index) ? { performedOrder: rank.get(index) } : {}),
          ...(d.difficulty ? { difficulty: d.difficulty } : {}),
          ...(d.notes.trim() ? { notes: d.notes.trim() } : {}),
          ...(d.implement ? { implement: d.implement } : {}),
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
