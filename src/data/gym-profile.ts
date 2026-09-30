import raw from './gym-profile.json';

/**
 * How a movement can be loaded in this gym.
 *
 * Loading is not a property of the movement: `bicep_curl` is done with a dumbbell,
 * a barbell or a pin-stack machine, each with its own base and ladder. The Plan
 * names the implement and the Log records the one actually used, so a swap at the
 * rack is data rather than an unexplained change in the numbers.
 *
 * There are three bar types. The rule separating them: count the bar when its
 * weight is a known fact, leave it out when counting would be a guess. The EZ bar
 * is a known ~10kg, so it is counted and its ladder starts at 10 (the bar alone).
 * Free Olympic bars are unreliably marked, so they stay uncounted and 0 means the
 * empty bar. The Smith carriage offsets its bar entirely, so plate weight is the
 * load and 0 is a real entry.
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
   * The weights that exist, lowest first. A gym has a ladder, not a step size
   * (dumbbells go up in 2.5s to 20kg and 5s above), so `rungs` lists the irregular
   * part and above the last one the ladder continues by `beyondStep`. There is
   * deliberately no ceiling: a guessed one would silently cap progression.
   */
  rungs: number[];
  beyondStep: number;
  /** True when a bigger number makes the movement easier, e.g. an assistance stack. */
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
 * The nearest weight that actually exists, so a plan or log never contains a
 * weight the gym does not own (e.g. a 5.5 kg dumbbell).
 *
 * Ties round down: lighter is never dangerous, heavier can be.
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
 * A stretch of the ladder around `value`: the rungs the Rung control draws.
 *
 * The window may come back short. Both ends of a ladder can clamp (`prevRung` stops
 * at the lightest weight, and `cardio` has `beyondStep: 0`), so a loop that trusted
 * them to keep moving would emit repeated rungs. Stopping instead makes the bottom
 * of the rack look like the bottom of the rack, and keeps the current rung centred.
 *
 * `currentIndex` saves callers from searching for the centre with `indexOf` on
 * floats they did not compute.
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
    if (next <= cursor) break; // no ladder above (an unloaded implement)
    above.push(next);
    cursor = next;
  }

  return { rungs: [...below, centre, ...above], currentIndex: below.length };
}

const round = (n: number) => Math.round(n * 100) / 100;
