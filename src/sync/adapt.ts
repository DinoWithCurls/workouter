import { DayLog, DayPlan, LogEntry, Week } from '@/api/schema';
import { defaultImplementFor, IMPLEMENT_IDS, ImplementId } from '@/data';
import type { Plan } from '@/schema';
import {
  ExerciseDraft,
  exerciseKey,
  hasAnyData,
  offPlanOf,
  type OffPlanEntry,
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

/** The day's type from the week summary, which knows the split. */
const typeOf = (week: Week, day: number): { type?: string } => {
  const type = week.days.find((d) => d.day === day)?.type;
  return type ? { type } : {};
};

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
      ...typeOf(week, d.day),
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

/** One exercise this phone logged, planned (with its slot) or off-plan (without). */
type Done = {
  slot: DayPlan['exercises'][number] | null;
  entry: OffPlanEntry | null;
  d: ExerciseDraft;
};

/**
 * One day of the draft, as the server takes it. A PUT replaces the whole day,
 * so entries for a slot no longer in the plan are carried over from the server's
 * copy rather than erased. Off-plan work is this phone's: it read the server's in
 * when it got the day (`draftFromLog`), and sends what it has now.
 *
 * A planned exercise the lifter gave no outcome is completed once every planned set
 * is in, and incomplete before that. An off-plan one is completed once a set is in.
 * One done instead of a planned exercise names that slot in `insteadOf`.
 */
export function toDayLog(plan: DayPlan, draft: WeekDraft, server: DayLog | null): DayLog {
  const planned: Done[] = plan.exercises.map((slot, i) => ({
    slot,
    entry: null,
    d: draft.exercises[exerciseKey(plan.day, i)],
  }));
  const extra: Done[] = offPlanOf(draft, plan.day).map((entry) => ({
    slot: null,
    entry,
    d: draft.exercises[exerciseKey(plan.day, entry.id)],
  }));
  const kept = [...planned, ...extra].filter((e) => e.d != null && hasAnyData(e.d));
  const rank = performedRanks(kept.map((e) => e.d));

  const entries: LogEntry[] = kept.map(({ slot, entry, d }, i) => {
    const outcome =
      d.outcome ??
      (slot ? (d.sets.length >= slot.targetSets ? 'completed' : 'incomplete') : d.sets.length > 0 ? 'completed' : 'skipped');
    const instead = entry?.insteadOf != null ? plan.exercises[entry.insteadOf]?.slotId : undefined;
    const patternId = slot ? slot.patternId : entry!.patternId;
    // A bodyweight movement is logged at 0 here and stored as no weight.
    const weightless = slot ? slot.targetWeightKg == null : (entry!.implement ?? defaultImplementFor(patternId)) === 'bodyweight';
    return {
      slotId: slot ? slot.slotId : null,
      ...(instead ? { insteadOf: instead } : {}),
      patternId,
      ...(d.implement ? { implement: d.implement } : entry?.implement ? { implement: entry.implement } : {}),
      sets: d.sets.map((s) => ({ weightKg: weightless && s.weightKg === 0 ? null : s.weightKg, reps: s.reps })),
      outcome,
      ...(d.difficulty ? { difficulty: d.difficulty } : {}),
      ...(d.notes.trim() ? { notes: d.notes.trim() } : {}),
      ...(rank.has(i) ? { performedOrder: rank.get(i) } : {}),
    };
  });

  const slots = new Set(plan.exercises.map((s) => s.slotId));
  const unseen = server?.entries.filter((e) => e.slotId && !slots.has(e.slotId)) ?? [];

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
 * The outcome is taken as the lifter's: the server cannot say whether it was
 * chosen or worked out from the sets.
 *
 * `firstLoggedAt` is set to the stored order, so the order survives the day
 * being sent again; real timestamps are far larger and sort after it.
 */
export function draftFromLog(
  plan: DayPlan,
  log: DayLog,
): { exercises: Record<string, ExerciseDraft>; offPlan: OffPlanEntry[] } {
  const exercises: Record<string, ExerciseDraft> = {};
  const offPlan: OffPlanEntry[] = [];
  for (const e of log.entries) {
    const d: ExerciseDraft = {
      sets: e.sets.map((s) => ({ weightKg: s.weightKg ?? 0, reps: s.reps })),
      outcome: e.outcome,
      notes: e.notes ?? '',
      ...(e.difficulty ? { difficulty: e.difficulty } : {}),
      ...(e.performedOrder != null ? { firstLoggedAt: e.performedOrder } : {}),
      ...implement(e.implement),
    };
    if (e.slotId == null) {
      // Off-plan work, numbered in the order the server keeps it.
      const id = `x${offPlan.length + 1}`;
      const instead = e.insteadOf ? plan.exercises.findIndex((s) => s.slotId === e.insteadOf) : -1;
      offPlan.push({
        id,
        patternId: e.patternId,
        ...implement(e.implement),
        ...(instead >= 0 ? { insteadOf: instead } : {}),
      });
      exercises[exerciseKey(plan.day, id)] = d;
      continue;
    }
    const i = plan.exercises.findIndex((s) => s.slotId === e.slotId);
    if (i >= 0) exercises[exerciseKey(plan.day, i)] = d;
  }
  return { exercises, offPlan };
}
