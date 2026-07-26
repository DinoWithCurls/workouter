import raw from './gym-profile.json';

/**
 * How a movement can be loaded *in this gym*.
 *
 * Deliberately not on the Movement. `bicep_curl` is done here three ways —
 * dumbbell, barbell, and a pin-stack machine — with three different bases and
 * three different ladders. So loading cannot be a property of the movement; it is
 * a property of the movement *as prescribed*. The Plan names the implement, the
 * Log records the one actually used, and a swap at the rack becomes data instead
 * of a mysterious change in the numbers.
 */
/**
 * Three bars, not one.
 *
 * `barbell` used to cover every bar in the gym, and that was wrong in two
 * directions at once: it is plates-only, which is right for the counterbalanced
 * Smith and wrong for the ~10kg EZ bar, and its ladder started at 5, so an empty
 * bar could not be logged at all — `snapToRung('barbell', 0)` returned 5 and
 * recorded plates that were never on.
 *
 * **The rule that separates them: count the bar when its weight is a fact, leave
 * it out when counting it would be a guess.** The EZ bar is a known ~10kg, so it
 * is counted and the ladder starts at 10 — the bar alone. Free Olympic bars here
 * run 15-20kg and are unreliably marked, so they stay uncounted and 0 means the
 * empty bar. The Smith's carriage offsets its bar entirely, so plate weight *is*
 * the load and 0 is a real, meaningful entry — it is his squat on-ramp.
 */
export type ImplementId =
  | 'dumbbell'
  | 'pin_stack'
  | 'plate_loaded'
  | 'barbell'
  | 'smith_bar'
  | 'ez_bar'
  | 'assist_stack'
  | 'bodyweight'
  | 'cardio';

export type Implement = {
  /** Column header over the weight stepper. Says what the number *means*. */
  label: string;
  basis: string;
  /**
   * The weights that exist, lowest first.
   *
   * A gym has a ladder, not a step size — dumbbells go up in 2.5 to 20kg and in 5s
   * above that, so any single `WEIGHT_STEP` constant is wrong somewhere. `rungs`
   * lists the irregular part; above the last one the ladder continues forever by
   * `beyondStep`. There is deliberately **no ceiling**: nobody has looked at the
   * top of the rack, and a guessed ceiling would silently cap progression while
   * looking like a safety rule.
   */
  rungs: number[];
  beyondStep: number;
  /** True when a bigger number makes the movement *easier* — an assistance stack. */
  inverted?: boolean;
};

const IMPLEMENTS = raw.implements as Record<ImplementId, Implement>;
const MOVEMENTS = raw.movements as Record<string, ImplementId[]>;

/** Every implement this gym has, for schema validation and pickers. */
export const IMPLEMENT_IDS = Object.keys(IMPLEMENTS) as ImplementId[];

export const getImplement = (id: ImplementId): Implement => IMPLEMENTS[id];

/** Every way this movement can be loaded here. First is the default. */
export function implementsFor(movementId: string): ImplementId[] {
  return MOVEMENTS[movementId] ?? [];
}

export function defaultImplementFor(movementId: string): ImplementId | undefined {
  return MOVEMENTS[movementId]?.[0];
}

export const isLoaded = (id: ImplementId) => id !== 'cardio';

/* ------------------------------------------------------------------ ladders */

const lastRung = (i: Implement) => i.rungs[i.rungs.length - 1];

/** The rung at or immediately above `value`. Unbounded above. */
export function rungAtOrAbove(implement: ImplementId, value: number): number {
  const i = getImplement(implement);
  const listed = i.rungs.find((r) => r >= value);
  if (listed != null) return listed;
  if (i.beyondStep <= 0) return lastRung(i);

  const top = lastRung(i);
  const steps = Math.ceil((value - top) / i.beyondStep);
  return round(top + steps * i.beyondStep);
}

/** The next rung strictly above `value` — what "+" does. */
export function nextRung(implement: ImplementId, value: number): number {
  const i = getImplement(implement);
  const listed = i.rungs.find((r) => r > value);
  if (listed != null) return listed;
  if (i.beyondStep <= 0) return lastRung(i);

  const top = lastRung(i);
  const steps = Math.floor((value - top) / i.beyondStep) + 1;
  return round(top + Math.max(1, steps) * i.beyondStep);
}

/** The next rung strictly below `value` — what "−" does. Never below the rack. */
export function prevRung(implement: ImplementId, value: number): number {
  const i = getImplement(implement);
  const below = [...i.rungs].reverse().find((r) => r < value);
  const top = lastRung(i);

  if (value > top && i.beyondStep > 0) {
    const steps = Math.ceil((value - top) / i.beyondStep) - 1;
    if (steps >= 1) return round(top + steps * i.beyondStep);
    return top;
  }

  return below ?? i.rungs[0];
}

/**
 * The nearest weight that actually exists.
 *
 * This is the guardrail the app never had: the stepper's step was a global 2.5 and
 * the number was freely typeable, so week 1 recorded a 5.5 kg dumbbell — a weight
 * this gym does not own. A plan asking for one is the coach guessing; a log
 * containing one is fiction.
 *
 * **Ties round down**, and that is a safety decision rather than a rounding
 * convention: this function decides what gets loaded onto a knee-sensitive leg
 * press. Lighter is never dangerous. Heavier can be.
 */
export function snapToRung(implement: ImplementId, value: number): number {
  const i = getImplement(implement);
  if (value <= i.rungs[0]) return i.rungs[0];

  const above = rungAtOrAbove(implement, value);
  if (above === value) return value;

  const below = prevRung(implement, above);
  return value - below <= above - value ? below : above;
}

/**
 * A stretch of the ladder around `value` — the rungs the Rung control draws.
 *
 * The steppers ask "what is one rung from here"; a ladder has to ask "what does
 * the rack look like around here", which is a different question and the reason
 * this exists rather than the card calling `nextRung` in a loop.
 *
 * **The window is allowed to come back short, and that is the point.** Both ends
 * of a ladder can clamp — `prevRung` stops at the lightest dumbbell in the gym,
 * and `cardio` has `beyondStep: 0` so even `nextRung` stands still. A loop that
 * trusted those functions to keep moving would emit `2.5, 2.5, 2.5` and draw
 * three ticks where the rack has one. Stopping instead means the bottom of the
 * rack *looks* like the bottom of the rack: fewer ticks below you, which is the
 * honest picture. Backfilling the count from above would slide the current rung
 * off centre and quietly claim weights below the lightest pair exist.
 *
 * `currentIndex` saves every caller from hunting for the centre with `indexOf`
 * on floats it did not compute.
 */
export type RungWindow = {
  /** Ascending, distinct, always containing the snapped value. */
  rungs: number[];
  /** Where the snapped value sits in `rungs`. Never -1. */
  currentIndex: number;
};

export function rungWindow(
  implement: ImplementId,
  value: number,
  before: number,
  after: number,
): RungWindow {
  const centre = snapToRung(implement, value);

  const below: number[] = [];
  let cursor = centre;
  for (let i = 0; i < Math.max(0, before); i++) {
    const next = prevRung(implement, cursor);
    if (next >= cursor) break; // bottom of the rack
    below.unshift(next);
    cursor = next;
  }

  const above: number[] = [];
  cursor = centre;
  for (let i = 0; i < Math.max(0, after); i++) {
    const next = nextRung(implement, cursor);
    if (next <= cursor) break; // no ladder above — an unloaded implement
    above.push(next);
    cursor = next;
  }

  return { rungs: [...below, centre, ...above], currentIndex: below.length };
}

const round = (n: number) => Math.round(n * 100) / 100;
