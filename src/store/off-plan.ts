import type { Movements } from '@/api/schema';
import {
  defaultImplementFor,
  getPattern,
  implementsFor,
  movementLibrary,
  type ImplementId,
  type MovementPattern,
} from '@/data';
import type { Plan } from '@/schema';
import type { DayTint } from '@/theme/palettes';

import { dayItems, exerciseKey, offPlanExercise, offPlanOf, type OffPlanEntry, type WeekDraft } from './log';
import { fw, measureOf, setText } from './logging';

/**
 * The rules of the Off-plan screen, as pure functions: what it offers, the muscle
 * chips, what each row says on the right, the line under the list, and what a picked
 * movement starts at. The screen draws these; the rules are tested here.
 */

/** What a day type trains, as the server filters it (`dayctx.DayMuscles`); any day offers cardio. */
const DAY_MUSCLES: Record<Exclude<DayTint, 'neutral'>, string[]> = {
  push: ['chest', 'shoulders', 'arms'],
  pull: ['back', 'arms', 'shoulders', 'forearms'],
  legs: ['legs', 'core', 'cardio'],
};

/** The order the chips come in, whichever of them a day has. */
const MUSCLE_ORDER = ['chest', 'back', 'shoulders', 'arms', 'forearms', 'legs', 'core', 'cardio'];

export type OffPlanOption = {
  patternId: string;
  name: string;
  /** "Back", as the chip says it. */
  muscle: string;
  implement: ImplementId | undefined;
  /** Where the weight wheel starts: the last load, if there was one. */
  startWeightKg?: number;
  /** On the right: "20 × 12", "20 kg", "never done", or nothing when it can't be known. */
  last: string;
  /** Under it: "last, week 7", "last, this week", "starts blank". */
  when: string;
};

export type OffPlanSource =
  /** The server's list: what the coach allows on this day, and what it left out. */
  | { kind: 'server'; movements: Movements }
  /** The server can't be read for this week: the bundled library. */
  | { kind: 'library' };

const title = (s: string) => s[0].toUpperCase() + s.slice(1);

/** The last set of a movement logged this week on this phone, on any day: the freshest there is. */
export function lastThisWeek(plan: Plan, draft: WeekDraft, patternId: string) {
  let best: { at: number; weightKg: number; reps: number; implement: ImplementId | undefined } | null = null;
  for (const day of plan.days) {
    for (const item of dayItems(day, draft)) {
      if (item.exercise.patternId !== patternId) continue;
      const d = draft.exercises[exerciseKey(day.dayNumber, item.ref)];
      const set = d?.sets.at(-1);
      const at = d?.restStartedAt ?? 0;
      if (set && (!best || at >= best.at)) {
        best = { at, ...set, implement: d.implement ?? item.exercise.implement ?? defaultImplementFor(patternId) };
      }
    }
  }
  return best;
}

/**
 * What a picked movement is done on: the one it was last done on if the gym profile
 * still allows it, else its default.
 */
const implementOf = (patternId: string, last?: string): ImplementId | undefined =>
  last && implementsFor(patternId).includes(last) ? last : defaultImplementFor(patternId);

/**
 * Every movement this day offers, by name. From the server, what the coach allows;
 * without it, the library's movements for the day's type. A day never holds the same
 * movement twice, so what the day already has, planned or added, is left out;
 * `excluding` is the planned movement being swapped out.
 */
export function offPlanOptions(
  source: OffPlanSource,
  tint: DayTint,
  plan: Plan,
  draft: WeekDraft,
  dayNumber: number,
  excluding?: string,
): OffPlanOption[] {
  const onDay = new Set([
    ...(plan.days.find((d) => d.dayNumber === dayNumber)?.exercises ?? []).map((e) => e.patternId),
    ...offPlanOf(draft, dayNumber).map((e) => e.patternId),
  ]);
  const known = (id: string): MovementPattern | undefined => getPattern(id);
  const fromServer =
    source.kind === 'server'
      ? source.movements.movements.map((m) => ({ pattern: known(m.patternId), server: m }))
      : movementLibrary().filter(
          (p) => tint === 'neutral' || p.muscle === 'cardio' || DAY_MUSCLES[tint].includes(p.muscle),
        ).map((pattern) => ({ pattern, server: undefined }));

  return fromServer
    .filter((o): o is typeof o & { pattern: MovementPattern } => o.pattern != null && o.pattern.id !== excluding && !onDay.has(o.pattern.id))
    .map(({ pattern, server }): OffPlanOption => {
      const mine = lastThisWeek(plan, draft, pattern.id);
      const theirs = server?.last;
      const implement = implementOf(pattern.id, mine?.implement ?? theirs?.implement);
      const base = { patternId: pattern.id, name: pattern.name, muscle: title(pattern.muscle), implement };
      const measure = measureOf(offPlanExercise({ id: '', patternId: pattern.id, implement }), implement);

      if (mine) {
        return {
          ...base,
          ...(measure.weighted ? { startWeightKg: mine.weightKg } : {}),
          last: setText(mine, measure).replace('×', ' × '),
          when: 'last, this week',
        };
      }
      if (theirs) {
        return {
          ...base,
          startWeightKg: theirs.weightKg,
          last: `${fw(theirs.weightKg)} kg`,
          when: theirs.week === plan.week ? 'last, this week' : `last, week ${theirs.week}`,
        };
      }
      // The server leaves out a last load of 0 (cardio, bodyweight), and the library
      // knows no history: either way "never done" might not be true.
      if (source.kind === 'library' || !measure.weighted || implement === 'bodyweight') {
        return { ...base, last: '', when: '' };
      }
      return { ...base, last: 'never done', when: 'starts blank' };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** "All", then the muscles the list has, in a fixed order. */
export function muscleChips(options: OffPlanOption[]): string[] {
  const has = new Set(options.map((o) => o.muscle.toLowerCase()));
  const extra = [...has].filter((m) => !MUSCLE_ORDER.includes(m)).sort();
  return ['All', ...[...MUSCLE_ORDER, ...extra].filter((m) => has.has(m)).map(title)];
}

/** The list as searched and filtered by the chip. */
export function filterOptions(options: OffPlanOption[], query: string, muscle: string): OffPlanOption[] {
  const q = query.trim().toLowerCase();
  return options.filter((o) => (muscle === 'All' || o.muscle === muscle) && (q === '' || o.name.toLowerCase().includes(q)));
}

/** "A and B", "A, B and C". */
const list = (names: string[]) =>
  names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : (names[0] ?? '');

const dayWord = (tint: DayTint) => (tint === 'neutral' ? 'this day' : `a ${tint} day`);

/**
 * The line under the list: whose list it is, and what it leaves out and why. A
 * movement the coach never plans is "never planned"; one an open issue blocks is
 * left out while it is open.
 */
export function footnote(source: OffPlanSource, tint: DayTint): string {
  if (source.kind === 'library') {
    return `Showing every movement for ${dayWord(tint)}. Without the server, the coach's limits aren't checked here.`;
  }
  const name = (id: string) => getPattern(id)?.name ?? id;
  const left = source.movements.leftOut;
  const never = left.filter((l) => l.excluded).map((l) => name(l.patternId));
  const blocked = left.filter((l) => !l.excluded && (l.blockedBy?.length ?? 0) > 0).map((l) => name(l.patternId));
  const parts = [`Showing what the coach allows on ${dayWord(tint)}.`];
  if (never.length > 0) parts.push(`${list(never)} ${never.length === 1 ? 'is' : 'are'} never planned.`);
  if (blocked.length > 0) {
    parts.push(`${list(blocked)} ${blocked.length === 1 ? 'is' : 'are'} left out while an issue is open.`);
  }
  return parts.join(' ');
}

/** "Add off-plan · Day 2", or "Swap Face Pull". */
export const offPlanTitle = (dayNumber: number, swapping?: string) =>
  swapping ? `Swap ${swapping}` : `Add off-plan · Day ${dayNumber}`;

export const offPlanSub = (swapping?: string) =>
  swapping
    ? `Recorded as “did this instead of ${swapping}”. It’s marked off-plan everywhere.`
    : 'Something extra, or a machine was busy. It’s marked off-plan everywhere, so it’s never mistaken for the coach’s plan.';

/** The entry a picked option adds to the day. */
export const entryFor = (option: OffPlanOption, insteadOf?: number): Omit<OffPlanEntry, 'id'> => ({
  patternId: option.patternId,
  ...(option.implement ? { implement: option.implement } : {}),
  ...(insteadOf != null ? { insteadOf } : {}),
  ...(option.startWeightKg != null ? { startWeightKg: option.startWeightKg } : {}),
});
