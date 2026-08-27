import { ImplementId } from '@/data';
import {
  Difficulty,
  LoggedSet,
  Plan,
  PlanExercise,
  WorkoutLog,
} from '@/schema';

/**
 * The in-progress log for one week. Exercises are keyed by their index within
 * the day rather than by patternId, because a day may legitimately repeat a
 * pattern and the index is what the UI is rendering anyway.
 */
export type ExerciseDraft = {
  sets: LoggedSet[];
  completed: boolean;
  /**
   * When the first set landed, epoch ms. Stamped by `logSet`, never entered.
   *
   * This exists to recover the order a day was actually *trained* in, which the
   * plan's array order does not tell you — he once did curls before rows and the
   * rows collapsed, and nothing in the log could explain why. Order is
   * load-bearing for diagnosing a regression, so it has to be recoverable, but
   * asking him to record it would never survive contact with a real session.
   */
  firstLoggedAt?: number;
  difficulty?: Difficulty;
  notes: string;
  /** The implement actually used this session — may differ from the plan's. */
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
 * The draft to render for an exercise nothing has been logged against yet.
 *
 * A shared frozen value rather than a fresh `emptyExerciseDraft()` per render:
 * a new object each time would change the card's props on every render and
 * defeat the memo on every exercise you haven't started.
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
 * **Why this is needed at all.** The draft is keyed `${dayNumber}:${exerciseIndex}`
 * — a *position*, not a movement. Re-importing a week keeps its log on purpose,
 * because losing a session to a re-paste would be unforgivable. That is right when
 * the correction is a typo'd load, and silently wrong when the replacement moves,
 * replaces or reorders an exercise: every set slides onto whatever now occupies
 * that index, and the exported Log claims a lift that never happened. It does not
 * fail, it does not warn, and the result is well-formed — the worst shape a bug
 * can take here, because it looks like data.
 *
 * So the log is carried across by **movement**, not by position: for each entry,
 * find where that `patternId` now sits on the same day.
 *
 * **Matched by occurrence, not just by id.** A day may legitimately prescribe the
 * same movement twice — a heavy and a light exposure — and those are different
 * slots with different logs. The nth occurrence in the old day maps to the nth in
 * the new one.
 *
 * Entries whose movement is gone from that day have nowhere to go and are dropped;
 * `dropped` counts them so the caller can say so rather than swallowing it. Losing
 * the sets for an exercise that is no longer prescribed is a real loss, but it is a
 * *visible* one, and the alternative is attributing them to a movement that was
 * never performed.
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
 * `targetReps` is a free-text string from the plan: "12-15", "15", "45s" for a
 * timed hold. Returns the number to prefill a rep field with — the top of a
 * range, since that's the number you're aiming at — or null when the target
 * isn't rep-shaped at all.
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
 * How many rows an exercise shows before you ask for more: one per planned set,
 * and never fewer than the sets you've actually logged.
 */
export const baseRowCount = (exercise: PlanExercise, logged: LoggedSet[]) =>
  Math.max(exercise.targetSets, logged.length);

/**
 * The rows shown under an exercise.
 *
 * Rows start prefilled from the plan's target. Once you log a set at anything
 * other than the target, that set becomes the baseline: every remaining
 * unlogged row re-prefills to what you *actually* just lifted, not to what the
 * plan hoped for. The plan's target stays visible above as a reference, but it
 * stops driving the prefill the moment reality contradicts it.
 *
 * `extraRows` are rows you asked for beyond the plan — an eighth set on a day
 * that felt good. They are **empty rows, not logged sets**: they render prefilled
 * and unlogged, exactly like a planned row you haven't done yet, and they become
 * real only when you tap ✓. Without this the app has no way to offer a row to
 * fill in, and "+ Add set" is forced to log a set that never happened.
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
 * A day is done when every exercise in it is done — **by the same definition of
 * done the rest of the app uses.**
 *
 * This used to read `d.completed` directly, which made "done" mean two different
 * things on one screen. `this-week.tsx` ticks each exercise row with
 * `isExerciseComplete` (the flag *or* every planned set logged), while the day
 * chip and the day banner asked this, which wanted the flag alone. So a day where
 * every set was logged showed a column of ✓ against a day that claimed to be
 * unfinished — and `initialDayNumber` reads this, so the app reopened on a
 * finished day the next morning rather than moving on.
 *
 * Resolved toward `isExerciseComplete` rather than the other way, because the
 * app's one metric is taps: if the sets are all in, demanding an extra
 * confirmation tap per exercise is a tap that buys nothing. MARK COMPLETED keeps
 * its job — it is how an exercise done *without numbers* gets recorded, which is
 * exactly the `completedWithoutSets` case the Log schema already names.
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

const hasAnyData = (d: ExerciseDraft) =>
  d.sets.length > 0 || d.completed || !!d.difficulty || d.notes.trim() !== '';

export type MissingDifficulty = { dayNumber: number; exerciseIndex: number; patternId: string };

/**
 * Any exercise with at least one logged set but no "how did it feel" rating.
 * `difficulty` drives next week's progression more than the raw numbers do
 * (see the skill's progression rule), so a set logged without it is a set the
 * coach can't act on — this is what the export gate checks before letting the
 * week out the door.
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
 * Today, in the lifter's own timezone.
 *
 * Not `toISOString()`, which is UTC: at +05:30 every export before 05:30 local
 * stamped `loggedAt` with yesterday's date. The coach reads that field, and a
 * training week that appears to start the day before it did is a small lie in the
 * one place the log is supposed to be the truth.
 */
const todayISO = () => {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
};

/**
 * Builds the Log JSON to hand back to the plan-generator skill.
 *
 * Partial weeks are fine and expected. A day you skipped is *omitted* rather
 * than emitted empty — the skill's contract is that a missing day means skipped,
 * and an empty day would read as "showed up and did nothing".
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

      /**
       * Rank by when the first set landed. Exercises with no logged set have no
       * time and so get no rank — they were noted, not performed, and inventing
       * a position for them would be fabricating the very thing this recovers.
       * The array itself stays in plan order; the rank is what carries "actually
       * trained third", so a reader isn't forced to infer order from position.
       */
      const rank = new Map<number, number>();
      kept
        .map((e, index) => ({ index, at: e.draft.firstLoggedAt }))
        .filter((e): e is { index: number; at: number } => e.at != null)
        // Keyed by position in `kept`, not by the timestamp: two exercises can
        // land in the same millisecond, and a timestamp key would silently
        // collapse them onto one rank.
        .sort((a, b) => a.at - b.at)
        .forEach((e, i) => rank.set(e.index, i + 1));

      const exercises = kept.map(({ exercise, draft: d }, index) => ({
          patternId: exercise.patternId,
          setsLogged: d.sets,
          // What was asked for, alongside what happened — the coach compares the
          // two, and can't if the Log only carries one of them.
          targetSets: exercise.targetSets,
          targetReps: exercise.targetReps,
          targetWeightKg: exercise.targetWeightKg,
          completed: d.completed,
          // Says out loud what `completed: true` with an empty `setsLogged` means,
          // so the coach cannot read it as a finished lift that simply produced no
          // numbers. See the field's note in the schema.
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
