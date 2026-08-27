import { z } from 'zod';

import { IMPLEMENT_IDS, PATTERN_IDS } from '@/data';

export const DIFFICULTIES = ['easy', 'moderate', 'hard', "couldn't complete"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

const patternId = z.string().refine((id) => PATTERN_IDS.includes(id), {
  message: `unknown patternId — must be one of the ${PATTERN_IDS.length} ids in the bundled movement library`,
});

/**
 * Which implement a movement is loaded on this session — optional, and absent
 * from any plan/log the coach hasn't been updated to emit yet. Left loose
 * about *which* movements legally offer which implement (that's
 * `implementsFor` in gym-profile.ts); rejecting an unknown movement/implement
 * pairing here would fail closed on a minor coach/library drift rather than
 * just falling back to the movement's default at the UI layer.
 */
const implementId = z.enum(IMPLEMENT_IDS).optional();

/* ---------------------------------------------------------------- Plan JSON */

export const PlanExerciseSchema = z.object({
  patternId,
  targetSets: z.number().int().positive(),
  targetReps: z.string(),
  /** null for bodyweight and cardio movements. */
  targetWeightKg: z.number().nonnegative().nullable(),
  restSeconds: z.number().int().nonnegative(),
  /**
   * Anything the lifter needs to know before starting the set — including how
   * to bail out of a movement that hurts. There is deliberately no structured
   * caution flag: a `kneeCaution` boolean hardcoded one person's body into the
   * contract, and rendering it as a warning chip made a feared movement easier
   * to silently skip. Procedure in prose beats a red badge. A general,
   * user-stated constraint model is still to be designed.
   */
  notes: z.string().optional().default(''),
  implement: implementId,
  /**
   * Which range-of-motion variant this exercise means, for movements with more
   * than one. Optional — absent for movements without variants, or for plans
   * predating this field. Kept as a loose string rather than an enum: unlike
   * implement (a fixed set of 7 across the whole gym), variant ids are
   * per-movement and open-ended.
   */
  romVariant: z.string().optional(),
});

export const PlanDaySchema = z.object({
  dayNumber: z.number().int().positive(),
  label: z.string(),
  exercises: z.array(PlanExerciseSchema).min(1),
});

export const PlanSchema = z.object({
  week: z.number().int().positive(),
  phase: z.string(),
  generatedAt: z.string(),
  coachNotes: z.string().optional().default(''),
  // Day count is whatever the Coach decides to prescribe — not a fixed
  // number. The check below is self-referential against the array's own
  // length rather than any hardcoded count, so a 5-day, 6-day (PPL) or any
  // other split all validate the same way.
  days: z
    .array(PlanDaySchema)
    .min(1, 'a plan must contain at least one day')
    .refine(
      (days) => {
        const numbers = [...days.map((d) => d.dayNumber)].sort((a, b) => a - b);
        return numbers.every((n, i) => n === i + 1);
      },
      { message: 'days must be numbered 1 through N with no duplicates or gaps' },
    ),
});

export type Plan = z.infer<typeof PlanSchema>;
export type PlanDay = z.infer<typeof PlanDaySchema>;
export type PlanExercise = z.infer<typeof PlanExerciseSchema>;

/* ----------------------------------------------------------------- Log JSON */

export const LoggedSetSchema = z.object({
  weightKg: z.number().nonnegative(),
  reps: z.number().int().nonnegative(),
});

/** Log days and exercises are allowed to be partial — a skipped day is real data. */
export const LogExerciseSchema = z.object({
  patternId,
  setsLogged: z.array(LoggedSetSchema).default([]),
  /**
   * What the plan asked for, copied in at export time.
   *
   * The coach's central progression rule is "did he hit `targetReps` across all
   * sets" — and without these the Log could not answer it. A Log used to carry
   * only what happened, never what was asked, so `[{60, 8}, {60, 7}]` was
   * unreadable: strong if the target was 6, a miss if it was 10. The coach was
   * left inferring the target from a plan it might no longer have in context.
   *
   * Harvested, not asked for — copied off the PlanExercise the draft is keyed
   * to, so this costs the lifter nothing. Optional so logs exported before this
   * field existed still parse.
   */
  targetSets: z.number().int().positive().optional(),
  targetReps: z.string().optional(),
  targetWeightKg: z.number().nonnegative().nullable().optional(),
  /**
   * Where this sat in the day as actually trained: 1 is what he started with.
   *
   * The plan's array order is what was *suggested*; this is what *happened*, and
   * they diverge whenever a machine is busy. It matters because fatigue runs
   * downhill — a lift that looks weak may just have been performed fourth. Only
   * present for exercises with a logged set, since nothing else has a time.
   */
  performedOrder: z.number().int().positive().optional(),
  completed: z.boolean().optional(),
  /**
   * Set when an exercise is marked done with **no sets recorded against it**.
   *
   * `completed` and `setsLogged` are independent, and week 2 exported three
   * exercises with `completed: true` and `setsLogged: []` — the work had happened
   * and lived in `notes` as prose, because the implement he actually used wasn't
   * offered and there was nowhere to put the numbers. Progression reads
   * `setsLogged`, so those exposures were invisible while the day still read as
   * finished: the worst possible combination, since it looks like data.
   *
   * The state itself is legitimate and is not blocked — an exercise done without
   * numbers is still an exercise done, and refusing the tap would just move the
   * loss somewhere quieter. What was missing is that the Log never *said* so.
   * This is that sentence, and it is derived at export, never entered.
   */
  completedWithoutSets: z.boolean().optional(),
  difficulty: z.enum(DIFFICULTIES).optional(),
  notes: z.string().optional(),
  /** The implement actually used — may differ from the plan's if a swap happened at the rack. */
  implement: implementId,
  romVariant: z.string().optional(),
});

export const LogDaySchema = z.object({
  // Not cross-validated against a specific Plan's day count here — a Log is
  // parsed on its own, so there's no "N" to check against.
  dayNumber: z.number().int().positive(),
  exercises: z.array(LogExerciseSchema).default([]),
});

export const LogSchema = z.object({
  week: z.number().int().positive(),
  loggedAt: z.string(),
  bodyweightKg: z.number().positive().optional(),
  days: z.array(LogDaySchema).default([]),
  generalNotes: z.string().optional(),
});

export type WorkoutLog = z.infer<typeof LogSchema>;
export type LogExercise = z.infer<typeof LogExerciseSchema>;
export type LoggedSet = z.infer<typeof LoggedSetSchema>;

/* --------------------------------------------------------------- Validation */

export type ValidationIssue = { path: string; message: string };

/**
 * Why a plan was rejected, which decides who is at fault and therefore what the
 * app should offer to do about it:
 *
 * - `malformed` — the text isn't JSON at all. Almost always a bad paste: half a
 *   message, the surrounding prose, a truncated clipboard. The user fixes this.
 * - `schema` — it parsed as JSON, but the plan itself is wrong. Claude fixes
 *   this, so the app offers to hand the errors back to it.
 */
export type ParseFailure = 'malformed' | 'schema';

export type ParseResult<T> =
  | { ok: true; value: T }
  | { ok: false; reason: ParseFailure; issues: ValidationIssue[] };

/**
 * Claude hands plans over inside a ```json fence, and copying the whole block is
 * the obvious thing to do — so accept it rather than rejecting a paste that is,
 * in every way that matters, correct.
 */
export function stripCodeFences(text: string): string {
  const trimmed = text.trim();

  const fenced = trimmed.match(/^```(?:json)?\s*\n([\s\S]*?)\n?```$/);
  if (fenced) return fenced[1].trim();

  // Prose either side of the JSON — take the outermost braces. `>= 0`, not `> 0`:
  // this used to skip the whole branch when the JSON started at index 0, so a
  // paste that opened with `{` and ended with "let me know how it goes" failed as
  // `malformed` — reported to the user as "your paste was cut short", which is the
  // wrong diagnosis for a paste that is merely too long.
  const first = trimmed.indexOf('{');
  const last = trimmed.lastIndexOf('}');
  if (first >= 0 && last > first) return trimmed.slice(first, last + 1);

  return trimmed;
}

/**
 * Parses pasted or picked text into a Plan. Never throws — a malformed paste is
 * an expected input, not an exception, and the caller renders the issues so you
 * can see which field is wrong instead of watching the app die.
 */
export function parsePlan(text: string): ParseResult<Plan> {
  let json: unknown;
  try {
    json = JSON.parse(stripCodeFences(text));
  } catch (e) {
    return {
      ok: false,
      reason: 'malformed',
      issues: [{ path: '(whole paste)', message: (e as Error).message }],
    };
  }

  const result = PlanSchema.safeParse(json);
  if (result.success) return { ok: true, value: result.data };

  return {
    ok: false,
    reason: 'schema',
    issues: result.error.issues.map((i) => ({
      path: i.path.length ? i.path.join('.') : '(root)',
      message: i.message,
    })),
  };
}
