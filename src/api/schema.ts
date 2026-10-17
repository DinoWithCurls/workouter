import { z } from 'zod';

/**
 * What the API sends, as the app reads it. The server is the authority on these
 * shapes: `workouter-api/docs/examples` holds one example of each, its tests
 * check the handlers against them, and `__tests__/schema.test.ts` here parses the
 * same files. Movement and implement ids are plain strings: the library only
 * grows, and a movement newer than the library this phone holds must not make a
 * whole day unreadable.
 */

export const PlanStateSchema = z.enum(['none', 'planning', 'ready', 'failed']);
export const LogStateSchema = z.enum(['none', 'partial', 'done']);

/**
 * Every week the server holds. `plan` and `log` are where each came from, absent when
 * there is none. `trainedDays` counts days with sets (or cardio done); `sets` includes
 * off-plan ones.
 */
export const WeeksSchema = z.object({
  weeks: z.array(
    z.object({
      week: z.number().int().positive(),
      plan: z.string().optional(),
      log: z.string().optional(),
      planDays: z.number().int().nonnegative(),
      phase: z.string(),
      trainedDays: z.number().int().nonnegative(),
      sets: z.number().int().nonnegative(),
    }),
  ),
});

export const WeekSchema = z.object({
  week: z.number().int().positive(),
  phase: z.string(),
  days: z.array(
    z.object({
      day: z.number().int().positive(),
      type: z.string(),
      label: z.string(),
      plan: PlanStateSchema,
      log: LogStateSchema,
      offPlanAllowed: z.boolean(),
    }),
  ),
});

export const SlotSchema = z.object({
  slotId: z.string(),
  patternId: z.string(),
  targetSets: z.number().int().positive(),
  targetReps: z.string(),
  targetWeightKg: z.number().nonnegative().nullable(),
  restSeconds: z.number().int().nonnegative().optional(),
  notes: z.string().optional(),
  implement: z.string().optional(),
});

export const DayPlanSchema = z.object({
  day: z.number().int().positive(),
  label: z.string(),
  generatedAt: z.string().optional(),
  source: z.string(),
  exercises: z.array(SlotSchema),
});

export const OutcomeSchema = z.enum(['completed', 'incomplete', 'skipped']);

export const LogEntrySchema = z.object({
  /** null is off-plan: done without a plan slot asking for it. */
  slotId: z.string().nullable(),
  /** On an off-plan entry: the slot it was done instead of (a machine was busy). */
  insteadOf: z.string().optional(),
  patternId: z.string(),
  implement: z.string().optional(),
  sets: z.array(z.object({ weightKg: z.number().nonnegative().nullable(), reps: z.number().int().nonnegative() })),
  outcome: OutcomeSchema,
  difficulty: z.enum(['easy', 'moderate', 'hard']).optional(),
  notes: z.string().optional(),
  performedOrder: z.number().int().nonnegative().optional(),
});

export const DayLogSchema = z.object({
  day: z.number().int().positive(),
  loggedAt: z.string().optional(),
  bodyweightKg: z.number().positive().optional(),
  notes: z.string().optional(),
  entries: z.array(LogEntrySchema),
});

export const DayLogStoredSchema = z.object({
  stored: z.boolean(),
  week: z.number().int().positive(),
  day: z.number().int().positive(),
  changed: z.boolean(),
  digests: z.number().int().optional(),
  painNotes: z.array(z.string()).optional(),
  ingest: z.string().optional(),
});

export const ReasonSchema = z.object({
  code: z.string(),
  text: z.string(),
  retryAt: z.string().optional(),
});

export const JobSchema = z.object({
  id: z.string(),
  kind: z.string(),
  week: z.number().int().positive(),
  days: z.array(z.number().int().positive()),
  backtest: z.boolean(),
  status: z.enum(['queued', 'running', 'done', 'failed']),
  spent: z.number().int().nonnegative(),
  error: z.string().optional(),
  reason: ReasonSchema.optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

/** One line of a planning job's progress, in the server's plain words. `n` counts a day's steps from 1. */
export const JobStepSchema = z.object({
  day: z.number().int().positive(),
  n: z.number().int().positive(),
  at: z.string(),
  text: z.string(),
});

export const JobStatusSchema = z.object({
  job: JobSchema,
  days: z.array(
    z.object({
      day: z.number().int().positive(),
      accepted: z.boolean(),
      /** The day as the agent wrote it, when accepted. Read the day plan for the slots as stored. */
      plan: z.unknown().optional(),
      tokens: z.number().int().nonnegative(),
      error: z.string().optional(),
      reason: ReasonSchema.optional(),
    }),
  ),
  steps: z.array(JobStepSchema).default([]),
});

export const MovementsSchema = z.object({
  day: z.number().int().positive(),
  type: z.string(),
  movements: z.array(
    z.object({
      patternId: z.string(),
      implements: z.array(z.string()),
      last: z
        .object({ weightKg: z.number(), implement: z.string().optional(), week: z.number().int().positive() })
        .optional(),
      limitedBy: z.array(z.object({ id: z.string(), level: z.string() })).optional(),
    }),
  ),
  /** The day type's movements not offered, and why: never planned, or blocked by open issues. */
  leftOut: z.array(
    z.object({ patternId: z.string(), excluded: z.boolean().optional(), blockedBy: z.array(z.string()).optional() }),
  ),
});

/**
 * The profile, as far as the app shows it. The planner reads it whole on every turn;
 * these are the parts the You screen draws. Loose: a key the app doesn't draw is
 * kept, so a profile read here and sent back loses nothing.
 */
export const ProfileSchema = z.looseObject({
  body: z.looseObject({ heightCm: z.number().optional(), weightKg: z.number().optional(), trainingAge: z.string().optional() }).optional(),
  goals: z.array(z.string()).optional(),
  schedule: z
    .looseObject({
      split: z.array(z.string()).optional(),
      daysPerWeek: z.number().optional(),
      sessionBudget: z.record(z.string(), z.looseObject({ minutes: z.number().optional() })).optional(),
    })
    .optional(),
  availability: z.looseObject({ awayUntil: z.string().optional(), note: z.string().optional() }).optional(),
  holds: z
    .array(
      z.looseObject({
        id: z.string(),
        text: z.string(),
        said: z.string().optional(),
        week: z.number().optional(),
        level: z.string().optional(),
        scope: z.string().optional(),
        endsWhen: z.string().optional(),
      }),
    )
    .optional(),
  openIssues: z
    .array(
      z.looseObject({
        id: z.string(),
        text: z.string(),
        reported: z.string().optional(),
        week: z.number().optional(),
        /** The week the server applies it from, when that is before the next plan. */
        fromWeek: z.number().optional(),
        observedOn: z.array(z.string()).optional(),
        loadPatterns: z.unknown().optional(),
        handling: z.string().optional(),
        clearsWhen: z.string().optional(),
      }),
    )
    .optional(),
  retiredIssues: z
    .array(z.looseObject({ id: z.string(), text: z.string(), retired: z.string().optional(), why: z.string().optional() }))
    .optional(),
  excludedMovements: z
    .array(z.looseObject({ patternId: z.string(), reason: z.string().optional(), prescribeInstead: z.string().optional() }))
    .optional(),
  deferredInPractice: z.looseObject({ patternIds: z.array(z.string()), handling: z.string().optional() }).optional(),
});

/**
 * What `GET /profile/view` answers: the profile for showing, with movement ids in
 * its prose already replaced by names, and the name of every id it holds exactly.
 * Never sent back: an edit starts from `GET /profile`.
 */
export const ProfileViewSchema = z.object({
  profile: ProfileSchema,
  names: z.record(z.string(), z.string()).default({}),
});

/**
 * The stored profile as the server keeps it, handed on untouched. Checked against
 * `ProfileSchema`, but not rebuilt by it: an edit sends the whole document back, and
 * a key the app doesn't draw must reach the server as it came.
 */
export const StoredProfileSchema = z.custom<Profile>((v) => ProfileSchema.safeParse(v).success);

/**
 * One thing the server's checks say about a plan. A finding is advice, not a refusal:
 * a plan with errors is still stored when he says so. Go sends no findings as `null`.
 */
export const PlanFindingSchema = z.object({
  severity: z.enum(['error', 'warn']),
  /** Which of the server's checks said it. */
  check: z.string().optional(),
  where: z.string(),
  message: z.string(),
});

/** What `PUT /weeks/{week}/plan` answers, with or without `dryRun`: `stored` is only there when it was kept. */
export const PlanCheckSchema = z.object({
  stored: z.boolean().optional(),
  findings: z
    .array(PlanFindingSchema)
    .nullish()
    .transform((f) => f ?? []),
});

/**
 * The movements the app can draw and the ways each can be loaded. The server is the
 * only source: the app holds the last answer, so a phone that has read it once works
 * with no connection.
 */
export const LibrarySchema = z.object({
  /** In the order the server lists them, which is the order pickers show. */
  movements: z.array(
    z.object({
      id: z.string(),
      muscle: z.string(),
      name: z.string(),
      /** Every way this movement can be loaded here. First is the default. */
      implements: z.array(z.string()),
      /** How to identify the machine on the gym floor. */
      spotIt: z.string().nullable(),
      youtube: z.string().nullable(),
      /**
       * Standing form cues and variant warnings. Static properties of the movement,
       * so they live here rather than in the plan, unlike an exercise's `notes`,
       * which is this week's instruction and changes week to week.
       */
      cues: z.array(z.string()),
      /**
       * A genuine second axis, distinct from implement, e.g. a dip done upright or
       * leaning. Only present on movements with more than one variant. The key is the
       * id plans and logs carry; `label` is the chip, and `cues` are added to the
       * movement's own.
       */
      romVariants: z.record(z.string(), z.object({ label: z.string(), cues: z.array(z.string()) })).optional(),
      defaultRomVariant: z.string().optional(),
    }),
  ),
  /** How each way of loading is weighed. */
  implements: z.record(
    z.string(),
    z.object({
      /** Column header over the weight stepper. Says what the number *means*. */
      label: z.string(),
      basis: z.string(),
      /**
       * The weights that exist, lowest first. Above the last one the ladder continues
       * by `beyondStep`; null is no ladder beyond it. There is no ceiling otherwise.
       */
      rungs: z.array(z.number()),
      beyondStep: z.number().nullable(),
      /** True when a bigger number makes the movement easier, e.g. an assistance stack. */
      inverted: z.boolean(),
    }),
  ),
});

export const ErrorSchema = z.object({ error: z.string(), code: z.string().optional() });

export type Weeks = z.infer<typeof WeeksSchema>;
export type Week = z.infer<typeof WeekSchema>;
export type Slot = z.infer<typeof SlotSchema>;
export type DayPlan = z.infer<typeof DayPlanSchema>;
export type Outcome = z.infer<typeof OutcomeSchema>;
export type LogEntry = z.infer<typeof LogEntrySchema>;
export type DayLog = z.infer<typeof DayLogSchema>;
export type DayLogStored = z.infer<typeof DayLogStoredSchema>;
export type Reason = z.infer<typeof ReasonSchema>;
/** What a week asks of him: a normal one, or the lighter one he picks for pain or soreness. */
export type Phase = 'build' | 'ease';
export type Job = z.infer<typeof JobSchema>;
export type JobStep = z.infer<typeof JobStepSchema>;
export type JobStatus = z.infer<typeof JobStatusSchema>;
export type Movements = z.infer<typeof MovementsSchema>;
export type PlanFinding = z.infer<typeof PlanFindingSchema>;
export type PlanCheck = z.infer<typeof PlanCheckSchema>;
export type Profile = z.infer<typeof ProfileSchema>;
export type ProfileView = z.infer<typeof ProfileViewSchema>;
export type Library = z.infer<typeof LibrarySchema>;
