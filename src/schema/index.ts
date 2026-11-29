import { z } from 'zod';

import { implementIds, patternIds } from '@/data';

/*
 * The app's Plan and Log types: the plan format a pasted plan is checked against
 * (`parsePlan`) and the log the app exports (`LogSchema`). The API's JSON is parsed
 * separately, in `api/schema.ts`, and adapted to these types in `sync/adapt.ts`.
 */

/**
 * How a set of sets felt, as the exported log spells it. "couldn't complete" is an
 * outcome, not a feeling; it is here because the exported log carries it as a
 * difficulty, and the planner reads that format.
 */
const DIFFICULTIES = ['easy', 'moderate', 'hard', "couldn't complete"] as const;

/** How it felt, as the app asks it and the server stores it. */
export const FEELINGS = ['easy', 'moderate', 'hard'] as const;
export type Feeling = (typeof FEELINGS)[number];

/** How an exercise ended, as the server stores it. */
export const OUTCOMES = ['completed', 'incomplete', 'skipped'] as const;
export type Outcome = (typeof OUTCOMES)[number];

const patternId = z.string().refine((id) => patternIds().includes(id), {
  message: `unknown patternId — must be one of the ${patternIds().length} ids in the movement library`,
});

/**
 * Which implement a movement is loaded on this session. Optional, so plans and logs
 * that predate the field still parse. Which movements legally offer which implement
 * is `implementsFor` in gym-profile.ts and is not enforced here: rejecting an
 * unknown pairing would fail on minor planner/library drift, whereas the UI can
 * fall back to the movement's default.
 */
const implementId = z
  .string()
  .refine((id) => implementIds().includes(id), { message: 'unknown implement — must be one the gym profile lists' })
  .optional();

/* ---------------------------------------------------------------- Plan JSON */

const PlanExerciseSchema = z.object({
  patternId,
  targetSets: z.number().int().positive(),
  targetReps: z.string(),
  /** null for bodyweight and cardio movements. */
  targetWeightKg: z.number().nonnegative().nullable(),
  restSeconds: z.number().int().nonnegative(),
  /**
   * Anything the lifter needs to know before starting the set, including how to
   * bail out of a movement that hurts. Deliberately prose, not a structured caution
   * flag: a flag hardcodes one person's body into the contract.
   */
  notes: z.string().optional().default(''),
  implement: implementId,
  /**
   * Which range-of-motion variant this exercise means, for movements with more
   * than one. A loose string, not an enum: unlike implements (a fixed set), variant
   * ids are per-movement and open-ended.
   */
  romVariant: z.string().optional(),
});

const PlanDaySchema = z.object({
  dayNumber: z.number().int().positive(),
  label: z.string(),
  /**
   * The day's type ("push", "pull", "legs"), when the plan came from the server,
   * which knows it from the split. A pasted plan has only the label.
   */
  type: z.string().optional(),
  exercises: z.array(PlanExerciseSchema).min(1),
});

const PlanSchema = z.object({
  week: z.number().int().positive(),
  phase: z.string(),
  generatedAt: z.string(),
  coachNotes: z.string().optional().default(''),
  // Day count is whatever the plan prescribes. The numbering check is relative to
  // the array's own length, so 5-day, 6-day or any other split validates alike.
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

const LoggedSetSchema = z.object({
  weightKg: z.number().nonnegative(),
  reps: z.number().int().nonnegative(),
});

/** Log days and exercises are allowed to be partial — a skipped day is real data. */
const LogExerciseSchema = z.object({
  patternId,
  setsLogged: z.array(LoggedSetSchema).default([]),
  /**
   * What the plan asked for, copied in at export time, so a log like
   * `[{60, 8}, {60, 7}]` can be judged against its target (strong at 6, a miss at
   * 10) without the planner needing the original plan. Optional so older logs parse.
   */
  targetSets: z.number().int().positive().optional(),
  targetReps: z.string().optional(),
  targetWeightKg: z.number().nonnegative().nullable().optional(),
  /**
   * Where this sat in the day as actually trained, 1 being first. Plan order is what
   * was suggested; this is what happened, which matters because fatigue runs
   * downhill. Only present for exercises with a logged set, since nothing else has
   * a time.
   */
  performedOrder: z.number().int().positive().optional(),
  completed: z.boolean().optional(),
  /**
   * Done in the gym without the plan asking for it: something extra, or in place of a
   * planned exercise whose machine was busy. It has no target.
   */
  unplanned: z.boolean().optional(),
  /**
   * Set when an exercise is marked done with no sets recorded against it.
   * `completed` and `setsLogged` are independent, and progression reads
   * `setsLogged`, so without this flag such an exercise would look like finished
   * data while being invisible to progression. The state is legitimate and not
   * blocked; this says so explicitly. Derived at export, never entered.
   */
  completedWithoutSets: z.boolean().optional(),
  difficulty: z.enum(DIFFICULTIES).optional(),
  notes: z.string().optional(),
  /** The implement actually used; may differ from the plan's if swapped at the rack. */
  implement: implementId,
  romVariant: z.string().optional(),
});

const LogDaySchema = z.object({
  // Not cross-validated against a Plan's day count: a Log is parsed on its own.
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
export type LoggedSet = z.infer<typeof LoggedSetSchema>;

/* --------------------------------------------------------------- Validation */

export type ValidationIssue = { path: string; message: string };

/**
 * Why a plan was rejected, which decides who is at fault and what the app offers:
 *
 * - `malformed`: the text isn't JSON at all, usually a bad paste (half a message,
 *   surrounding prose, a truncated clipboard). The user fixes this.
 * - `schema`: it parsed as JSON but the plan is wrong. The planner fixes this, so
 *   the app offers to hand the errors back.
 */
type ParseFailure = 'malformed' | 'schema';

type ParseResult<T> =
  | { ok: true; value: T }
  | { ok: false; reason: ParseFailure; issues: ValidationIssue[] };

/**
 * Plans often arrive inside a ```json fence, and copying the whole block is the
 * natural thing to do, so accept it.
 */
function stripCodeFences(text: string): string {
  const trimmed = text.trim();

  const fenced = trimmed.match(/^```(?:json)?\s*\n([\s\S]*?)\n?```$/);
  if (fenced) return fenced[1].trim();

  // Prose either side of the JSON: take the outermost braces. `>= 0`, not `> 0`, so
  // JSON starting at index 0 with trailing prose is still extracted rather than
  // misreported as a truncated paste.
  const first = trimmed.indexOf('{');
  const last = trimmed.lastIndexOf('}');
  if (first >= 0 && last > first) return trimmed.slice(first, last + 1);

  return trimmed;
}

/**
 * Parses pasted or picked text into a Plan. Never throws: a malformed paste is an
 * expected input, and the caller renders the issues so the bad field is visible.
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
