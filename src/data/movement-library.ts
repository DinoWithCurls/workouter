import raw from './movement-library.json';

export type RomVariant = {
  /** Chip label — not the plan/log id, which is the map key. */
  label: string;
  /** Cues specific to this variant, appended to the movement's shared cues. */
  cues: string[];
};

export type MovementPattern = {
  id: string;
  muscle: string;
  name: string;
  /** How to identify the machine on the gym floor. */
  spotIt: string;
  /**
   * Standing form cues and variant warnings. Static properties of the movement,
   * so they live here rather than in the plan — unlike an exercise's `notes`,
   * which is this week's instruction and changes week to week.
   */
  cues: string[];
  youtube: string;
  /**
   * A genuine second axis, distinct from implement, e.g. a dip done upright or
   * leaning. Only present on movements with more than one variant; folding this
   * into implement ids would conflate equipment with movement.
   */
  romVariants?: Record<string, RomVariant>;
  defaultRomVariant?: string;
};

/**
 * The assertion is load-bearing: TypeScript infers the JSON's patterns as a union of
 * literal object types, and once two movements carry different romVariant keys it
 * widens each to include the other's key as `undefined`, which no longer satisfies
 * `Record<string, RomVariant>`. Shape is enforced by the movement-library tests.
 */
export const MOVEMENT_LIBRARY: MovementPattern[] = raw.patterns as MovementPattern[];

const byId = new Map(MOVEMENT_LIBRARY.map((p) => [p.id, p]));

export function getPattern(patternId: string): MovementPattern | undefined {
  return byId.get(patternId);
}

export function romVariantsFor(patternId: string): Record<string, RomVariant> | undefined {
  return byId.get(patternId)?.romVariants;
}

export function defaultRomVariantFor(patternId: string): string | undefined {
  return byId.get(patternId)?.defaultRomVariant;
}

/**
 * The plan JSON is authored by the planner, which must not invent a patternId outside
 * this list. Import validation enforces that, so a bad plan is rejected at the door
 * rather than rendering a blank card.
 */
export const PATTERN_IDS = MOVEMENT_LIBRARY.map((p) => p.id);
