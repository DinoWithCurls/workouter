import type { DayLog, DayPlan, LogEntry, Slot, Weeks } from '@/api/schema';
import { defaultImplementFor, getPattern } from '@/data';
import type { PlanExercise } from '@/schema';

import { loadText, measureOf, targetText, type RepUnit } from './logging';

/**
 * The rules of History, as pure functions: what each week's line says, and each
 * past day as plan against what was done. Everything here is the server's record;
 * the screens draw it and decide nothing.
 */

type WeekRow = Weeks['weeks'][number];

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** "5 of 6 days trained · 92 sets". A week with no plan counts what was trained. */
export function weekLine(w: WeekRow): string {
  const trained = w.planDays > 0 ? `${w.trainedDays} of ${plural(w.planDays, 'day')} trained` : `${plural(w.trainedDays, 'day')} trained`;
  return `${trained} · ${plural(w.sets, 'set')}`;
}

/** What a week is called beside its number: only the lighter one is named. */
export const weekKind = (phase: string): string | null => (phase === 'ease' ? 'lighter' : null);

export type HistoryWeek = { week: number; kind: string | null; line: string; current: boolean };

/** Newest first. `current` is the week the Week tab shows; it opens there, not here. */
export function historyWeeks(weeks: Weeks | undefined, current: number | undefined): HistoryWeek[] {
  return [...(weeks?.weeks ?? [])]
    .sort((a, b) => b.week - a.week)
    .map((w) => ({ week: w.week, kind: weekKind(w.phase), line: weekLine(w), current: w.week === current }));
}

/* ------------------------------------------------------------- one past day */

/** `changed` is off-plan, `faint` is nothing there yet, `muted` a planned one not done. */
export type Tone = 'ink' | 'changed' | 'muted' | 'faint';
/** `note` is the user's note on an entry with no sets: then it is the only record of what happened. */
type HistoryRow = { name: string; plan: string; done: string; tone: Tone; note?: string };
type HistoryDay = { kind: 'rows'; rows: HistoryRow[] } | { kind: 'empty'; text: string };

/** The library's name, or an id it doesn't know (week 1 has some) in plain words. */
const nameOf = (patternId: string) => {
  const known = getPattern(patternId)?.name;
  if (known) return known;
  const words = patternId.replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/**
 * How a set reads: timed work in its unit, a set with a weight as "40×12", and one
 * at bodyweight (no weight, or 0) as its reps. Goes by what was logged, not by what
 * the library says the movement is loaded with: a movement it doesn't know still
 * shows its weights.
 */
function setsText(sets: LogEntry['sets'], repUnit: RepUnit): string {
  const one = (s: LogEntry['sets'][number]) => {
    if (repUnit === 's') return `${s.reps}s`;
    if (repUnit === 'min') return `${s.reps} min`;
    return s.weightKg ? `${loadText(s.weightKg)}×${s.reps}` : String(s.reps);
  };
  return sets.map(one).join('  ');
}

const repUnitOf = (targetReps: string): RepUnit => measureOf({ targetReps } as PlanExercise, undefined).repUnit;

/** "3 × 8–12 @ 40": the target, and the load when it has one. */
function planText(slot: Slot): string {
  const at = repUnitOf(slot.targetReps) === 'reps' && slot.targetWeightKg ? ` @ ${loadText(slot.targetWeightKg)}` : '';
  return `${targetText(slot as PlanExercise)}${at}`;
}

const isCardio = (e: LogEntry) => (e.implement ?? defaultImplementFor(e.patternId)) === 'cardio';

/** Every set, measured as the slot asked, or as reps (minutes for cardio) off-plan. */
const setsDone = (entry: LogEntry, slot: Slot | undefined) =>
  setsText(entry.sets, repUnitOf(slot?.targetReps ?? (isCardio(entry) ? '20 min' : '10')));

/**
 * An entry with no sets: a cardio block done is "done"; anything else says what
 * became of it, with the user's note, which is then the only record (an exercise can
 * be ticked done with the sets written in the note).
 */
function withoutSets(entry: LogEntry): Pick<HistoryRow, 'done' | 'tone' | 'note'> {
  if (entry.outcome === 'completed' && isCardio(entry)) return { done: 'done', tone: 'ink' };
  const done = entry.outcome === 'skipped' ? 'skipped' : entry.outcome === 'incomplete' ? 'couldn’t finish' : 'no sets logged';
  return { done, tone: 'muted', ...(entry.notes ? { note: entry.notes } : {}) };
}

/**
 * A day of a past week: each planned exercise with what was done, then the
 * off-plan ones. A day with a plan and no log is "Not logged"; one with neither is
 * "Not planned". Read-only: a bad week stays as it was trained.
 */
export function historyDay(plan: DayPlan | null, log: DayLog | null): HistoryDay {
  const entries = log?.entries ?? [];
  if (!plan && entries.length === 0) return { kind: 'empty', text: 'Not planned' };
  if (entries.length === 0) return { kind: 'empty', text: 'Not logged' };

  const slots = plan?.exercises ?? [];
  const bySlot = new Map(slots.map((s) => [s.slotId, s]));
  const rows: HistoryRow[] = slots.map((slot) => {
    const base = { name: nameOf(slot.patternId), plan: planText(slot) };
    const entry = entries.find((e) => e.slotId === slot.slotId);
    const swap = entries.find((e) => e.slotId == null && e.insteadOf === slot.slotId);
    if (entry && entry.sets.length > 0) {
      const short = entry.outcome === 'incomplete' ? ' · couldn’t finish' : '';
      return { ...base, plan: base.plan + short, done: setsDone(entry, slot), tone: 'ink' };
    }
    if (swap) return { ...base, done: `swapped for ${nameOf(swap.patternId)}`, tone: 'muted' };
    if (entry) return { ...base, ...withoutSets(entry) };
    return { ...base, done: 'not logged', tone: 'faint' };
  });

  for (const e of entries) {
    if (e.slotId != null && bySlot.has(e.slotId)) continue;
    const instead = e.insteadOf ? bySlot.get(e.insteadOf) : undefined;
    rows.push({
      name: nameOf(e.patternId),
      plan: instead ? `off-plan · instead of ${nameOf(instead.patternId)}` : 'off-plan',
      ...(e.sets.length > 0 ? { done: setsDone(e, undefined), tone: 'changed' as const } : withoutSets(e)),
    });
  }
  return { kind: 'rows', rows };
}
