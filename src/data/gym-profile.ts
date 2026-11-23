import type { Library } from '@/api/schema';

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
 *
 * Ids are plain strings: the library only grows, and the server's list is the one
 * that counts.
 */
export type ImplementId = string;

type Implement = {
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
  /** 0 when nothing lies beyond the last rung. */
  beyondStep: number;
  /** True when a bigger number makes the movement easier, e.g. an assistance stack. */
  inverted?: boolean;
};

let implementsById: Record<ImplementId, Implement> = {};
let loadingOf: Record<string, ImplementId[]> = {};

/** Takes the gym's implements and which movement uses which from a library. */
export function holdGymProfile(lib: Library) {
  implementsById = Object.fromEntries(
    Object.entries(lib.implements).map(([id, i]) => [id, { ...i, beyondStep: i.beyondStep ?? 0 }]),
  );
  loadingOf = Object.fromEntries(lib.movements.map((m) => [m.id, m.implements]));
}

/** Every implement this gym has, for schema validation and pickers. */
export const implementIds = (): ImplementId[] => Object.keys(implementsById);

export const getImplement = (id: ImplementId): Implement => implementsById[id];

/** Every way this movement can be loaded here. First is the default. */
export function implementsFor(movementId: string): ImplementId[] {
  return loadingOf[movementId] ?? [];
}

export function defaultImplementFor(movementId: string): ImplementId | undefined {
  return loadingOf[movementId]?.[0];
}

export const isLoaded = (id: ImplementId) => id !== 'cardio';

/* ------------------------------------------------------------------ ladders */

const lastRung = (i: Implement) => i.rungs[i.rungs.length - 1];

/** The rung at or immediately above `value`, in `beyondStep`s past the last rung; the last rung when there are none. */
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
 * Ties go to the easier side: lighter is never dangerous, heavier can be. On a stack
 * that helps (`inverted`), easier is the bigger number.
 */
export function snapToRung(implement: ImplementId, value: number): number {
  const i = getImplement(implement);
  if (value <= i.rungs[0]) return i.rungs[0];

  const above = rungAtOrAbove(implement, value);
  if (above === value) return value;

  const below = prevRung(implement, above);
  const toBelow = value - below;
  const toAbove = above - value;
  if (toBelow !== toAbove) return toBelow < toAbove ? below : above;
  return i.inverted ? above : below;
}

const round = (n: number) => Math.round(n * 100) / 100;
