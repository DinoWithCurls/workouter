import raw from './movement-library.json';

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
  kneeSensitive?: boolean;
};

export const MOVEMENT_LIBRARY: MovementPattern[] = raw.patterns;

const byId = new Map(MOVEMENT_LIBRARY.map((p) => [p.id, p]));

export function getPattern(patternId: string): MovementPattern | undefined {
  return byId.get(patternId);
}

/**
 * The plan JSON is authored by the Claude skill, which is instructed never to
 * invent a patternId outside this list. Import validation enforces that, so a
 * bad plan is rejected at the door rather than rendering a blank card.
 */
export const PATTERN_IDS = MOVEMENT_LIBRARY.map((p) => p.id);

export function isKneeSensitive(patternId: string): boolean {
  return byId.get(patternId)?.kneeSensitive === true;
}
