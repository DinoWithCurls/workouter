import { defaultImplementFor, getPattern } from '@/data';
import type { Plan, PlanDay } from '@/schema';
import type { DayTint } from '@/theme/palettes';

import {
  dayItems,
  findMissingDifficulty,
  isDayComplete,
  isItemDone,
  itemDraft,
  realItems,
  unfinished,
  type DayItem,
  type WeekDraft,
} from './log';
import { dayTint, equipmentCopy, loadText, measureOf, setText, targetText } from './logging';

/**
 * The rules of the Week screen, as pure functions: what each day tile shows, what
 * the day's status says, what each exercise row says, where Resume goes, and when
 * How it felt is asked for. The screen draws these; the rules are tested here.
 */

/** The week is drawn as at least seven days; days past the plan's are rest. */
const WEEK_LENGTH = 7;

/**
 * Which day Week opens to: the first day not yet done. Positional, not calendar-based:
 * the plan decides the day count and what each day is. If every day is done, the
 * last one, so there is still something to look at. A week with nothing planned
 * yet opens on day 1: the coach plans a week one day at a time.
 */
export function initialDayNumber(plan: Plan, draft: WeekDraft): number {
  const sorted = [...plan.days].sort((a, b) => a.dayNumber - b.dayNumber);
  const next = sorted.find((d) => !isDayComplete(plan, draft, d.dayNumber));
  return (next ?? sorted.at(-1))?.dayNumber ?? 1;
}

/* ---------------------------------------------------------------- one day */

type DayStats = {
  /** Exercises done, by `isItemDone`. */
  done: number;
  total: number;
  /** A set or an outcome is in. */
  started: boolean;
  /**
   * Planned sets in, over planned sets: the bar across a started tile. Counted in
   * sets so it moves with every set; an exercise with an outcome counts in full.
   */
  progress: number;
};

export function dayStats(day: PlanDay, draft: WeekDraft): DayStats {
  // A swapped-out exercise doesn't count; what replaced it does. An off-plan exercise
  // counts as one set's worth: it is done once a set is in.
  const items = realItems(dayItems(day, draft));
  const drafts = items.map((it) => itemDraft(day.dayNumber, it, draft));
  const worth = (it: DayItem) => Math.max(1, it.exercise.targetSets);
  const planned = items.reduce((n, it) => n + worth(it), 0);
  const setsIn = items.reduce(
    (n, it, i) => n + (drafts[i].outcome != null ? worth(it) : Math.min(drafts[i].sets.length, worth(it))),
    0,
  );
  return {
    done: items.filter((it) => isItemDone(day.dayNumber, it, draft)).length,
    total: items.length,
    started: drafts.some((d) => d.sets.length > 0 || d.outcome != null),
    progress: setsIn / planned,
  };
}

/** Beside the day's title: "done", "2 of 6 done", "6 exercises". */
export function dayStatus(stats: DayStats): string {
  if (stats.done === stats.total) return 'done';
  if (stats.started) return `${stats.done} of ${stats.total} done`;
  return `${stats.total} ${stats.total === 1 ? 'exercise' : 'exercises'}`;
}

/* ------------------------------------------------------------- the strip */

/**
 * A day of the plan is done, started or planned. A day the server lists but has no
 * plan for yet is not planned, planning or stopped; anything past both is rest.
 */
export type TileState = 'done' | 'started' | 'planned' | 'none' | 'planning' | 'failed' | 'rest';

/** A day of the week as the server lists it, planned or not. */
export type ServerDay = { day: number; type: string; label: string; plan: 'none' | 'planning' | 'ready' | 'failed' };

export type Tile = {
  dayNumber: number;
  /** Under the tile: "Push", or the plan's label's first word when the type is unknown. */
  label: string;
  state: TileState;
  /** The bar across a started tile, 0 to 1: `DayStats.progress`. */
  progress: number;
  tint: DayTint;
};

const TYPE_LABELS: Record<Exclude<DayTint, 'neutral'>, string> = { push: 'Push', pull: 'Pull', legs: 'Legs' };

/** "Push" when the day's type is known, else the label's first word ("Shoulders & Traps" is "Shoulders"). */
export function dayTypeLabel(day: Pick<PlanDay, 'label' | 'type'>): string {
  const tint = dayTint(day);
  return tint === 'neutral' ? day.label.split(/[\s&,+/]+/)[0] : TYPE_LABELS[tint];
}

/**
 * One tile per day of the week: the plan's days, the days the server lists with no
 * plan yet, then rest to make seven. `server` is absent until the server is read,
 * and while it can't be.
 */
export function dayStripTiles(plan: Plan, draft: WeekDraft, server?: ServerDay[]): Tile[] {
  const count = Math.max(WEEK_LENGTH, plan.days.length);
  return Array.from({ length: count }, (_, i): Tile => {
    const dayNumber = i + 1;
    const day = plan.days.find((d) => d.dayNumber === dayNumber);
    if (!day) {
      const u = unplannedDay(dayNumber, server);
      return { dayNumber, label: u.label, state: u.state, progress: 0, tint: u.tint };
    }
    const s = dayStats(day, draft);
    const state: TileState = s.done === s.total ? 'done' : s.started ? 'started' : 'planned';
    return { dayNumber, label: dayTypeLabel(day), state, progress: s.progress, tint: dayTint(day) };
  });
}

export type Unplanned = {
  state: Extract<TileState, 'planned' | 'none' | 'planning' | 'failed' | 'rest'>;
  /** Under the tile. */
  label: string;
  title: string;
  /** Beside the title; empty for rest. */
  status: string;
  /** The card in place of the rows. */
  text: string;
  tint: DayTint;
};

const UNPLANNED: Record<ServerDay['plan'], Pick<Unplanned, 'state' | 'status' | 'text'>> = {
  none: { state: 'none', status: 'not planned', text: "isn't planned yet." },
  planning: { state: 'planning', status: 'planning', text: 'Being planned now. You can train another day meanwhile.' },
  failed: { state: 'failed', status: 'stopped', text: 'Planning this day stopped. Nothing is lost.' },
  // Planned on the server, and on its way to this phone.
  ready: { state: 'planned', status: '', text: "Getting this day's plan from the server." },
};

/**
 * A day with no plan on this phone. A training day the server lists is still to be
 * planned (or being, or stopped); its rest days, and any day it doesn't list, are rest.
 */
export function unplannedDay(dayNumber: number, server?: ServerDay[]): Unplanned {
  const s = server?.find((d) => d.day === dayNumber);
  if (!s || s.type === 'rest') {
    return {
      state: 'rest',
      label: 'Rest',
      title: `Day ${dayNumber} · Rest`,
      status: '',
      text: 'Rest day. Nothing to plan or log.',
      tint: 'neutral',
    };
  }
  const { state, status, text } = UNPLANNED[s.plan];
  const title = `Day ${dayNumber} · ${s.label}`;
  return {
    state,
    status,
    label: dayTypeLabel(s),
    title,
    text: state === 'none' ? `${title} ${text}` : text,
    tint: dayTint(s),
  };
}

/* --------------------------------------------------------- exercise rows */

export type Row = {
  name: string;
  kind: 'planned' | 'offPlan' | 'swapped';
  /**
   * The sets logged ("40×12  40×11  +1"), or the target ("3 × 8–12") before any.
   * An ended day says what became of the rest: "skipped", "40×12 · couldn't finish".
   * Off-plan: "off-plan · instead of Face Pull · 20×15". Swapped: "swapped for Cable Crunch".
   */
  sub: string;
  /** The planned load and its unit; null when the exercise has no weight wheel. */
  load: { value: string; unit: string } | null;
  /** One per planned set (more if more were logged, at most six): logged or not. */
  beads: boolean[];
  done: boolean;
  /** Sets are in but it isn't done: the row being trained. */
  live: boolean;
  setsDone: number;
  planned: number;
  /** The item tapping the row opens: a swapped-out exercise opens what replaced it. */
  opens: number;
};

/** How many logged sets the row writes out before "+n". */
const SETS_SHOWN = 3;
const MAX_BEADS = 6;

const nameOf = (patternId: string) => getPattern(patternId)?.name ?? patternId;

export function exerciseRow(dayNumber: number, item: DayItem, items: DayItem[], draft: WeekDraft): Row {
  const { exercise } = item;
  const d = itemDraft(dayNumber, item, draft);
  const implement = d.implement ?? exercise.implement ?? defaultImplementFor(exercise.patternId);
  const measure = measureOf(exercise, implement);
  const n = d.sets.length;
  const done = isItemDone(dayNumber, item, draft);
  const base = { name: nameOf(exercise.patternId), setsDone: n, planned: exercise.targetSets, opens: item.index };

  if (item.swappedTo != null) {
    const by = items[item.swappedTo];
    return {
      ...base,
      kind: 'swapped',
      sub: `swapped for ${by ? nameOf(by.exercise.patternId) : 'another exercise'}`,
      load: null,
      beads: [],
      done: true,
      live: false,
      opens: item.swappedTo,
    };
  }

  const shown = d.sets.slice(0, SETS_SHOWN).map((s) => setText(s, measure)).join('  ');
  const logged = n > SETS_SHOWN ? `${shown}  +${n - SETS_SHOWN}` : shown;
  const unit = equipmentCopy(implement, measure).unit;

  if (item.offPlan) {
    const instead = item.offPlan.insteadOf != null ? items[item.offPlan.insteadOf] : undefined;
    const label = instead ? `off-plan · instead of ${nameOf(instead.exercise.patternId)}` : 'off-plan';
    // The load it is being done at: the last set's, else where the wheel starts.
    const at = d.sets.at(-1)?.weightKg ?? exercise.targetWeightKg;
    return {
      ...base,
      kind: 'offPlan',
      sub: n > 0 ? `${label} · ${logged}` : label,
      load: measure.weighted ? { value: loadText(at), unit } : null,
      beads: Array.from({ length: Math.min(MAX_BEADS, Math.max(1, n)) }, (_, i) => i < n),
      done,
      live: !done && n > 0,
    };
  }

  return {
    ...base,
    kind: 'planned',
    sub:
      n === 0
        ? d.outcome === 'skipped'
          ? 'skipped'
          : targetText(exercise)
        : d.outcome === 'incomplete'
          ? `${logged} · couldn’t finish`
          : logged,
    load: measure.weighted ? { value: loadText(exercise.targetWeightKg), unit } : null,
    beads: Array.from({ length: Math.min(MAX_BEADS, Math.max(exercise.targetSets, n)) }, (_, i) => i < n),
    done,
    live: !done && n > 0,
  };
}

/* ---------------------------------------- what to do next on the day */

export type Resume = { exerciseIndex: number; name: string; set: number };

/** The first exercise not yet done, and the set it is on. Null once the day is done. */
export function resumeTarget(day: PlanDay, draft: WeekDraft): Resume | null {
  const item = dayItems(day, draft).find((it) => !isItemDone(day.dayNumber, it, draft));
  if (!item) return null;
  return {
    exerciseIndex: item.index,
    name: nameOf(item.exercise.patternId),
    set: itemDraft(day.dayNumber, item, draft).sets.length + 1,
  };
}

export type MissingFeel = { text: string; cta: string; exerciseIndex: number };

/** "A", "A and B", "A, B and C". */
const listOf = (names: string[]) =>
  names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0];

/** The day's exercises with sets but no How it felt, which the next plan is built from. */
const feelGaps = (plan: Plan, draft: WeekDraft, dayNumber: number) =>
  findMissingDifficulty(plan, draft).filter((m) => m.dayNumber === dayNumber);

const feelText = (gaps: { patternId: string }[]) =>
  `How it felt is missing on ${listOf(gaps.map((m) => nameOf(m.patternId)))}. The next plan is built from it.`;

/**
 * Once a day is done, the exercises with sets but no How it felt, which the next
 * plan is built from. Null while the day is still being trained: the question is
 * asked on Logging as the sets go in, and this is the reminder after.
 */
export function missingFeel(plan: Plan, draft: WeekDraft, dayNumber: number): MissingFeel | null {
  if (!isDayComplete(plan, draft, dayNumber)) return null;
  const missing = feelGaps(plan, draft, dayNumber);
  if (missing.length === 0) return null;
  return {
    text: feelText(missing),
    cta: `Go to ${nameOf(missing[0].patternId)}`,
    exerciseIndex: missing[0].exerciseIndex,
  };
}

/* ------------------------------------------------------ ending a day early */

/** A day has a set in: it can be completed, or ended here. */
export const hasSets = (day: PlanDay, draft: WeekDraft) =>
  dayItems(day, draft).some((item) => itemDraft(day.dayNumber, item, draft).sets.length > 0);

/**
 * What the End day dialog says: which exercises are skipped, which keep their sets as
 * "couldn't finish", and, when How it felt is missing, that the next plan is built from it.
 */
export function endDayText(plan: Plan, draft: WeekDraft, day: PlanDay): string {
  const { incomplete, skipped, unstarted } = unfinished(day, draft);
  const name = (item: DayItem) => nameOf(item.exercise.patternId);
  const sets = (item: DayItem) => itemDraft(day.dayNumber, item, draft).sets.length;
  const gaps = feelGaps(plan, draft, day.dayNumber);
  return [
    skipped.length > 0 ? `${listOf(skipped.map(name))} will be marked skipped.` : '',
    ...incomplete.map((item) => `${name(item)} keeps its ${sets(item)} ${sets(item) === 1 ? 'set' : 'sets'} as couldn't finish.`),
    unstarted.length > 0 ? `${listOf(unstarted.map(name))} ${unstarted.length > 1 ? 'were' : 'was'} added but not started, and won't be sent.` : '',
    gaps.length > 0 ? feelText(gaps) : '',
  ]
    .filter(Boolean)
    .join(' ');
}

/* --------------------------------------------- the week's end, planning again */

/**
 * Nothing is left to train in the server's week: every training day is planned and
 * completed. A day not planned, being planned or stopped is still to do.
 */
export function weekDone(week: number, server: ServerDay[] | undefined, completed: string[]): boolean {
  const training = (server ?? []).filter((d) => d.type !== 'rest');
  return training.length > 0 && training.every((d) => d.plan === 'ready' && completed.includes(`${week}:${d.day}`));
}

/** A planned day with no set logged can be planned again; after the first set it is off-plan or nothing. */
export const canReplan = (day: PlanDay | undefined, draft: WeekDraft, server: ServerDay | undefined) =>
  day != null && server?.plan === 'ready' && !hasSets(day, draft);
