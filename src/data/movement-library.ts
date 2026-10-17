import type { Library } from '@/api/schema';

export type MovementPattern = Library['movements'][number];

export type RomVariant = NonNullable<MovementPattern['romVariants']>[string];

let patterns: MovementPattern[] = [];
let byId = new Map<string, MovementPattern>();

/** Takes the movements from a library, in the order it lists them. */
export function holdMovements(lib: Library) {
  patterns = lib.movements;
  byId = new Map(patterns.map((p) => [p.id, p]));
}

export const movementLibrary = (): MovementPattern[] => patterns;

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
export const patternIds = (): string[] => patterns.map((p) => p.id);
