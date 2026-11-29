import {
  defaultImplementFor,
  defaultRomVariantFor,
  getImplement,
  implementsFor,
  isLoaded,
  nextRung,
  prevRung,
  romVariantsFor,
  snapToRung,
  type ImplementId,
} from '@/data';
import type { LoggedSet, PlanDay, PlanExercise } from '@/schema';
import type { DayTint } from '@/theme/palettes';

import { parseTargetReps, type ExerciseDraft } from './log';

/**
 * The rules of the Logging screen, as pure functions: what the wheels offer, what
 * the beads and the Log set button say, when How it felt is asked, how long the rest
 * has run. The screen draws these and keeps nothing else; the rules are tested here.
 */

/* ----------------------------------------------------------- what is measured */

export type RepUnit = 'reps' | 's' | 'min';

export type Measure = {
  /** A weight wheel beside the reps one. False for timed holds and cardio. */
  weighted: boolean;
  repUnit: RepUnit;
  /** How far one tap moves the reps wheel: seconds go in fives. */
  repStep: number;
};

/**
 * What an exercise is measured in, from its target ("12-15", "30s", "20 min") and
 * how it is loaded. A timed hold has one wheel, in seconds.
 */
export function measureOf(exercise: PlanExercise, implement: ImplementId | undefined): Measure {
  const target = exercise.targetReps.trim();
  const repUnit: RepUnit = /\d\s*s(ec(ond)?s?)?$/i.test(target)
    ? 's'
    : /\d\s*min/i.test(target)
      ? 'min'
      : 'reps';
  return {
    weighted: repUnit === 'reps' && implement != null && isLoaded(implement),
    repUnit,
    repStep: repUnit === 's' ? 5 : 1,
  };
}

/* --------------------------------------------------------------- equipment */

type EquipmentCopy = { label: string; basis: string; unit: string };

/**
 * What each way of loading is called on screen, and what its number means. The
 * gym profile's own labels are written for the planner; these are the lifter's.
 */
const EQUIPMENT: Record<ImplementId, EquipmentCopy> = {
  pin_stack: { label: 'Weight stack', basis: 'the number is where the pin is', unit: 'kg' },
  plate_loaded: { label: 'Plate-loaded', basis: 'all plates, both sides added', unit: 'kg' },
  assist_stack: { label: 'Assisted machine', basis: 'help given · lower is stronger', unit: 'kg help' },
  dumbbell: { label: 'Dumbbell', basis: 'one dumbbell, not the pair', unit: 'kg each' },
  barbell: { label: 'Barbell', basis: 'plates only, not the bar · 0 is the empty bar', unit: 'kg plates' },
  smith_bar: { label: 'Smith machine', basis: 'plates only · 0 is real', unit: 'kg plates' },
  ez_bar: { label: 'EZ bar', basis: 'the bar and its plates · 10 is the bar alone', unit: 'kg' },
  bodyweight: { label: 'Bodyweight', basis: 'weight added · 0 is bodyweight alone', unit: 'kg added' },
  cardio: { label: 'Cardio', basis: 'measured in time', unit: '' },
};

const TIMED: Record<Exclude<RepUnit, 'reps'>, EquipmentCopy> = {
  s: { label: 'Timed', basis: 'measured in seconds', unit: 's' },
  min: { label: 'Timed', basis: 'measured in minutes', unit: 'min' },
};

/** An implement newer than this build has no lifter's wording: the server's label stands in. */
const copyFor = (id: ImplementId): EquipmentCopy =>
  EQUIPMENT[id] ?? { label: getImplement(id)?.label ?? id, basis: '', unit: 'kg' };

export function equipmentCopy(implement: ImplementId | undefined, measure: Measure): EquipmentCopy {
  if (measure.repUnit !== 'reps') return TIMED[measure.repUnit];
  return implement ? copyFor(implement) : { label: '', basis: '', unit: '' };
}

/**
 * The line above the target. A switch away from the plan's equipment says what the
 * plan had, in the changed colour.
 */
export function equipmentLine(
  implement: ImplementId | undefined,
  planned: ImplementId | undefined,
  measure: Measure,
): { text: string; changed: boolean } {
  const e = equipmentCopy(implement, measure);
  const changed = implement != null && planned != null && implement !== planned;
  if (!changed) return { text: e.basis ? `${e.label} · ${e.basis}` : e.label, changed };
  return { text: `${e.label} (plan: ${copyFor(planned).label.toLowerCase()}) · ${e.basis}`, changed };
}

export type Equipment = ReturnType<typeof resolveEquipment>;

/** What an exercise is done on and how it is measured: the plan's, then the lifter's switches. */
export function resolveEquipment(
  exercise: PlanExercise,
  draft: Pick<ExerciseDraft, 'implement' | 'romVariant'>,
  offPlan: boolean,
) {
  const plannedImplement = exercise.implement ?? defaultImplementFor(exercise.patternId);
  // Off-plan work had no plan, so a different equipment isn't a change from it.
  const asPlanned = offPlan ? undefined : plannedImplement;
  const implement: ImplementId | undefined = draft.implement ?? plannedImplement;
  const romOptions = romVariantsFor(exercise.patternId) ?? {};
  const plannedRom = exercise.romVariant ?? defaultRomVariantFor(exercise.patternId);
  const measure = measureOf(exercise, implement);
  // The target is the plan's number, so it reads in the plan's unit: 30 kg of help stays
  // help after a switch to bodyweight, where the same number would mean weight added.
  const planMeasure = measureOf(exercise, plannedImplement);
  return {
    plannedImplement,
    asPlanned,
    implement,
    implementOptions: implementsFor(exercise.patternId),
    romOptions,
    plannedRom,
    romVariant: draft.romVariant ?? plannedRom,
    measure,
    copy: equipmentCopy(implement, measure),
    planMeasure,
    planUnit: equipmentCopy(plannedImplement, planMeasure).unit,
  };
}

/* ------------------------------------------------------------------ wheels */

/** What the wheels are set to: the set Log set will save. */
export type WheelValues = { weightKg: number | null; reps: number };

/** A load as written on screen: "40", "2.5", "—" for none yet. */
export const loadText = (v: number | null | undefined) => (v == null ? '—' : String(v));

/**
 * Where the wheels start: the last set logged, so the next set follows yours, or the
 * plan's target before any. The weight is snapped onto the equipment's rungs; a
 * weighted exercise the plan gave no load starts empty ("—") unless it is
 * bodyweight, where 0 is bodyweight alone.
 */
export function startingValues(
  exercise: PlanExercise,
  sets: LoggedSet[],
  implement: ImplementId | undefined,
  measure: Measure,
): WheelValues {
  const last = sets.at(-1);
  if (last) return { weightKg: measure.weighted ? last.weightKg : null, reps: last.reps };

  const reps = parseTargetReps(exercise.targetReps) ?? 0;
  if (!measure.weighted || !implement) return { weightKg: null, reps };
  if (exercise.targetWeightKg == null) return { weightKg: implement === 'bodyweight' ? 0 : null, reps };
  return { weightKg: snapToRung(implement, exercise.targetWeightKg), reps };
}

/** The rung above, shown over the weight wheel. An empty wheel starts at the lightest. */
export function weightUp(implement: ImplementId, value: number | null): number {
  return value == null ? getImplement(implement).rungs[0] : nextRung(implement, value);
}

/** The rung below, or null at the bottom of the rack (or with nothing set yet). */
export function weightDown(implement: ImplementId, value: number | null): number | null {
  if (value == null) return null;
  const below = prevRung(implement, value);
  return below < value ? below : null;
}

export const repsUp = (value: number, step: number) => value + step;

/** One step down, or null when that would reach zero. */
export const repsDown = (value: number, step: number): number | null =>
  value > step ? value - step : null;

/**
 * The weight after a switch to `implement`, snapped onto its rungs. Between a stack
 * that helps and one that loads (an assisted and a bodyweight pull-up) the number means
 * the opposite, so it is not carried: back on the planned equipment it is the plan's
 * weight, on bodyweight 0 (bodyweight alone), and otherwise empty, for the lifter to set.
 */
export function onNewEquipment(
  implement: ImplementId,
  measure: Measure,
  w: number | null,
  from?: ImplementId,
  plan?: { implement?: ImplementId; weightKg?: number | null },
): number | null {
  if (!measure.weighted) return w;
  if (from && !!getImplement(from).inverted !== !!getImplement(implement).inverted) {
    if (implement === plan?.implement && plan.weightKg != null) return snapToRung(implement, plan.weightKg);
    return implement === 'bodyweight' ? 0 : null;
  }
  return w == null ? w : snapToRung(implement, w);
}

/* ------------------------------------------------------------------- beads */

export type Bead = {
  kind: 'logged' | 'editing' | 'now' | 'upcoming';
  /** "Set 2", "Extra 4", or "editing". */
  label: string;
  /** "40×12", "45s", "now". */
  value: string;
};

/** A set as a bead writes it. */
export function setText(set: { weightKg: number | null; reps: number }, measure: Measure): string {
  if (measure.repUnit === 's') return `${set.reps}s`;
  if (measure.repUnit === 'min') return `${set.reps} min`;
  if (!measure.weighted) return String(set.reps);
  return `${loadText(set.weightKg)}×${set.reps}`;
}

/**
 * One bead per planned set, plus the next one past them. Sets past the plan are
 * "Extra n". Upcoming beads show what the wheels say, so a changed weight carries
 * forward to every set still to come.
 */
export function beads(
  planned: number,
  sets: LoggedSet[],
  working: WheelValues,
  editIndex: number | null,
  measure: Measure,
): Bead[] {
  const n = sets.length;
  const editing = editIndex != null;
  const count = Math.max(planned, n + (editing ? 0 : 1));
  const label = (i: number) => (planned > 0 && i >= planned ? `Extra ${i + 1}` : `Set ${i + 1}`);

  return Array.from({ length: count }, (_, i): Bead => {
    if (i < n) {
      return i === editIndex
        ? { kind: 'editing', label: 'editing', value: setText(sets[i], measure) }
        : { kind: 'logged', label: label(i), value: setText(sets[i], measure) };
    }
    if (i === n && !editing) return { kind: 'now', label: label(i), value: 'now' };
    return { kind: 'upcoming', label: label(i), value: setText(working, measure) };
  });
}

/* ---------------------------------------------------------------- Log set */

type LogButton = {
  label: string;
  /** Past the plan the button drops to a quiet fill: still there, no longer the next step. */
  quiet: boolean;
};

export function logButton(planned: number, logged: number, editIndex: number | null): LogButton {
  if (editIndex != null) return { label: `Update set ${editIndex + 1}`, quiet: false };
  if (planned > 0 && logged >= planned) return { label: 'Log extra set', quiet: true };
  return { label: `Log set ${logged + 1}`, quiet: false };
}

/** The values the button will save: "40 × 12", "45 s". */
export function logValue(working: WheelValues, measure: Measure): string {
  if (measure.repUnit === 's') return `${working.reps} s`;
  if (measure.repUnit === 'min') return `${working.reps} min`;
  if (!measure.weighted) return String(working.reps);
  return `${loadText(working.weightKg)} × ${working.reps}`;
}

/** A weighted set can't be saved with no weight on the wheel. */
export const canLog = (working: WheelValues, measure: Measure) =>
  !(measure.weighted && working.weightKg == null);

/** The set Log set saves. A weightless exercise is stored at 0. */
export const toSet = (working: WheelValues): LoggedSet => ({
  weightKg: working.weightKg ?? 0,
  reps: working.reps,
});

/**
 * Asked once the planned sets are in and How it felt is still empty, and not while
 * a set is being corrected.
 */
export const askFeel = (
  planned: number,
  logged: number,
  answered: boolean,
  editing: boolean,
) => planned > 0 && logged >= planned && !answered && !editing;

/** The inline question. One planned set is "Set logged", not "All 1 sets logged". */
export const feelQuestion = (planned: number) =>
  planned === 1 ? 'Set logged. How did it feel?' : `All ${planned} sets logged. How did it feel?`;

/* ------------------------------------------------------------- changed line */

/**
 * The line under the wheels when the set differs from the plan: a switched
 * equipment, or a weight off the plan's. Null when nothing differs.
 */
export function changedLine(
  exercise: PlanExercise,
  working: WheelValues,
  implement: ImplementId | undefined,
  planned: ImplementId | undefined,
  measure: Measure,
): string | null {
  // Off-plan work had no plan to differ from.
  if (!measure.weighted || exercise.targetSets === 0) return null;
  const e = equipmentCopy(implement, measure);
  if (implement != null && planned != null && implement !== planned) {
    return `On ${e.label.toLowerCase()} now · ${e.unit}`;
  }
  if (exercise.targetWeightKg == null || working.weightKg === exercise.targetWeightKg) return null;
  return `Plan said ${loadText(exercise.targetWeightKg)} ${e.unit} · the next sets follow yours`;
}

/** The weight on the wheel differs from the plan's, so it draws in the changed colour. */
export const weightChanged = (exercise: PlanExercise, working: WheelValues, measure: Measure) =>
  measure.weighted && exercise.targetSets > 0 && exercise.targetWeightKg != null && working.weightKg !== exercise.targetWeightKg;

/** Above an off-plan exercise's name: "Off-plan · instead of Plank", or "Off-plan". */
export const offPlanLabel = (insteadOf?: string) => (insteadOf ? `Off-plan · instead of ${insteadOf}` : 'Off-plan');

/* ---------------------------------------------------------------- the target */

/** "3 × 8–12", the range with an en dash as the design writes it. */
export const targetText = (exercise: PlanExercise) =>
  `${exercise.targetSets} × ${exercise.targetReps.replace(/(\d)\s*-\s*(\d)/, '$1–$2')}`;

/** The rest the plan asks for, or a minute when it doesn't say. */
export const restSecondsOf = (exercise: PlanExercise) => exercise.restSeconds || 60;

/* -------------------------------------------------------------- rest timer */

export const clockText = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export type Rest = { text: string; fraction: number; done: boolean };

/**
 * How long the rest has run, from when the last set was logged. Computed from the
 * stored time rather than counted, so it is right after the app was in the
 * background. Past the rest it says so and keeps counting.
 */
export function restState(startedAt: number, now: number, restSeconds: number): Rest {
  const elapsed = Math.max(0, Math.floor((now - startedAt) / 1000));
  const done = elapsed >= restSeconds;
  return {
    text: done ? `done · ${clockText(elapsed)}` : `${clockText(elapsed)} of ${clockText(restSeconds)}`,
    fraction: Math.min(1, elapsed / restSeconds),
    done,
  };
}

/* ---------------------------------------------------------------- day type */

/**
 * The day's type, for its ink: the server's when it sent one, else read from the
 * label ("Push", "Back & Biceps", "Legs & Core"). Anything else draws neutral.
 */
export function dayTint(day: Pick<PlanDay, 'label' | 'type'>): DayTint {
  const known = (t: string | undefined): DayTint | null =>
    t === 'push' || t === 'pull' || t === 'legs' ? t : null;
  const fromServer = known(day.type?.toLowerCase());
  if (fromServer) return fromServer;
  const label = day.label.toLowerCase();
  if (/\bpush\b|chest/.test(label)) return 'push';
  if (/\bpull\b|\bback\b/.test(label)) return 'pull';
  if (/\blegs?\b|glute|hamstring|quad/.test(label)) return 'legs';
  return 'neutral';
}

/** "Day 2 · Pull": the back link on Logging. */
export const dayTitle = (day: Pick<PlanDay, 'dayNumber' | 'label'>) => `Day ${day.dayNumber} · ${day.label}`;
