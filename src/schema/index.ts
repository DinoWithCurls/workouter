import { z } from 'zod';

import { PATTERN_IDS } from '@/data/movement-library';

export const DIFFICULTIES = ['easy', 'moderate', 'hard', "couldn't complete"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

const patternId = z.string().refine((id) => PATTERN_IDS.includes(id), {
  message: `unknown patternId — must be one of the ${PATTERN_IDS.length} ids in the bundled movement library`,
});

/* ---------------------------------------------------------------- Plan JSON */

export const PlanExerciseSchema = z.object({
  patternId,
  targetSets: z.number().int().positive(),
  targetReps: z.string(),
  /** null for bodyweight and cardio movements. */
  targetWeightKg: z.number().nonnegative().nullable(),
  restSeconds: z.number().int().nonnegative(),
  kneeCaution: z.boolean().optional().default(false),
  notes: z.string().optional().default(''),
});

export const PlanDaySchema = z.object({
  dayNumber: z.number().int().min(1).max(5),
  label: z.string(),
  exercises: z.array(PlanExerciseSchema).min(1),
});

export const PlanSchema = z.object({
  week: z.number().int().positive(),
  phase: z.string(),
  generatedAt: z.string(),
  coachNotes: z.string().optional().default(''),
  days: z
    .array(PlanDaySchema)
    .length(5, 'a plan must contain exactly 5 days')
    .refine(
      (days) => [1, 2, 3, 4, 5].every((n) => days.some((d) => d.dayNumber === n)),
      { message: 'days must be numbered 1 through 5, with no duplicates or gaps' },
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
  completed: z.boolean().optional(),
  kneePain: z.boolean().optional(),
  difficulty: z.enum(DIFFICULTIES).optional(),
  notes: z.string().optional(),
});

export const LogDaySchema = z.object({
  dayNumber: z.number().int().min(1).max(5),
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
export type ParseResult<T> =
  | { ok: true; value: T }
  | { ok: false; issues: ValidationIssue[] };

/**
 * Parses pasted or picked text into a Plan. Never throws — a malformed paste is
 * an expected input, not an exception, and the caller renders the issues so you
 * can see which field is wrong instead of watching the app die.
 */
export function parsePlan(text: string): ParseResult<Plan> {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (e) {
    return {
      ok: false,
      issues: [{ path: '(whole file)', message: `not valid JSON — ${(e as Error).message}` }],
    };
  }

  const result = PlanSchema.safeParse(json);
  if (result.success) return { ok: true, value: result.data };

  return {
    ok: false,
    issues: result.error.issues.map((i) => ({
      path: i.path.length ? i.path.join('.') : '(root)',
      message: i.message,
    })),
  };
}
