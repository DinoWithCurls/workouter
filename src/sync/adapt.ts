import { DayLog, DayPlan, LogEntry, Week } from '@/api/schema';
import { IMPLEMENT_IDS, ImplementId } from '@/data';
import type { Plan } from '@/schema';
import {
  ExerciseDraft,
  exerciseKey,
  hasAnyData,
  performedRanks,
  todayISO,
  type WeekDraft,
} from '@/store/log';

/**
 * Between the server's days and the app's week. The screens draw a `Plan` and
 * log into a `WeekDraft`; the server holds a plan and a log per day, with a
 * `slotId` on every planned exercise. Exercise i of a day here is slot i of the
 * server's day, so the slot is found again by position.
 */

const implement = (id: string | undefined): { implement?: ImplementId } =>
  id && (IMPLEMENT_IDS as readonly string[]).includes(id) ? { implement: id as ImplementId } : {};

/** The week as the app draws it, from the days the server has planned. */
export function toPlan(week: Week, days: DayPlan[]): Plan {
  const sorted = [...days].sort((a, b) => a.day - b.day);
  return {
    week: week.week,
    phase: week.phase,
    generatedAt: sorted.map((d) => d.generatedAt ?? '').sort().at(-1) ?? '',
    coachNotes: '',
    days: sorted.map((d) => ({
      dayNumber: d.day,
      label: d.label,
      exercises: d.exercises.map((s) => ({
        patternId: s.patternId,
        targetSets: s.targetSets,
        targetReps: s.targetReps,
        targetWeightKg: s.targetWeightKg,
        restSeconds: s.restSeconds ?? 0,
        notes: s.notes ?? '',
        ...implement(s.implement),
      })),
    })),
  };
}

/**
 * One day of the draft, as the server takes it. A PUT replaces the whole day,
 * so entries this phone cannot show (off-plan, or for a slot no longer in the
 * plan) are carried over from the server's copy rather than erased.
 *
 * "Couldn't complete" is an outcome, not a difficulty: it is sent as
 * `incomplete` with no difficulty, and `draftFromLog` reads it back.
 */
export function toDayLog(plan: DayPlan, draft: WeekDraft, server: DayLog | null): DayLog {
  const kept = plan.exercises
    .map((slot, i) => ({ slot, d: draft.exercises[exerciseKey(plan.day, i)] }))
    .filter((e): e is { slot: DayPlan['exercises'][number]; d: ExerciseDraft } => e.d != null && hasAnyData(e.d));
  const rank = performedRanks(kept.map((e) => e.d));

  const entries: LogEntry[] = kept.map(({ slot, d }, i) => {
    const couldnt = d.difficulty === "couldn't complete";
    const done = !couldnt && (d.completed || d.sets.length >= slot.targetSets);
    return {
      slotId: slot.slotId,
      patternId: slot.patternId,
      ...(d.implement ? { implement: d.implement } : {}),
      // A bodyweight movement is logged at 0 here and stored as no weight.
      sets: d.sets.map((s) => ({
        weightKg: slot.targetWeightKg == null && s.weightKg === 0 ? null : s.weightKg,
        reps: s.reps,
      })),
      outcome: done ? 'completed' : 'incomplete',
      ...(d.difficulty && d.difficulty !== "couldn't complete" ? { difficulty: d.difficulty } : {}),
      ...(d.notes.trim() ? { notes: d.notes.trim() } : {}),
      ...(rank.has(i) ? { performedOrder: rank.get(i) } : {}),
    };
  });

  const slots = new Set(plan.exercises.map((s) => s.slotId));
  const unseen = server?.entries.filter((e) => !e.slotId || !slots.has(e.slotId)) ?? [];

  return {
    day: plan.day,
    // A new day is dated today; a day the server has keeps its date, or its lack of one.
    ...(server ? (server.loggedAt ? { loggedAt: server.loggedAt } : {}) : { loggedAt: todayISO() }),
    ...((draft.bodyweightKg ?? server?.bodyweightKg) != null
      ? { bodyweightKg: draft.bodyweightKg ?? server?.bodyweightKg }
      : {}),
    ...(server?.notes ? { notes: server.notes } : {}),
    entries: [...entries, ...unseen],
  };
}

/**
 * The server's log of a day as draft entries, for a phone that has not logged
 * it: a fresh install, or a day logged elsewhere. Only planned slots have a
 * place in the draft; the rest stays on the server and `toDayLog` keeps it.
 *
 * An `incomplete` outcome with no difficulty is "couldn't complete", which is
 * how `toDayLog` sends it, and how the older logs said it.
 *
 * `firstLoggedAt` is set to the stored order, so the order survives the day
 * being sent again; real timestamps are far larger and sort after it.
 */
export function draftFromLog(plan: DayPlan, log: DayLog): Record<string, ExerciseDraft> {
  const out: Record<string, ExerciseDraft> = {};
  for (const e of log.entries) {
    const i = e.slotId ? plan.exercises.findIndex((s) => s.slotId === e.slotId) : -1;
    if (i < 0) continue;
    out[exerciseKey(plan.day, i)] = {
      sets: e.sets.map((s) => ({ weightKg: s.weightKg ?? 0, reps: s.reps })),
      completed: e.outcome === 'completed',
      notes: e.notes ?? '',
      ...(e.difficulty
        ? { difficulty: e.difficulty }
        : e.outcome === 'incomplete'
          ? { difficulty: "couldn't complete" as const }
          : {}),
      ...(e.performedOrder != null ? { firstLoggedAt: e.performedOrder } : {}),
      ...implement(e.implement),
    };
  }
  return out;
}
