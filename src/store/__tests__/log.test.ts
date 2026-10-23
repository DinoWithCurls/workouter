import { LogSchema, PlanExercise } from '@/schema';
import { validPlan } from '@/schema/__fixtures__/plan';
import {
  addOffPlan,
  buildLogJson,
  emptyExerciseDraft,
  emptyWeekDraft,
  endDay,
  ExerciseDraft,
  exerciseKey,
  findMissingDifficulty,
  isDayComplete,
  isExerciseComplete,
  normalizeWeekDraft,
  parseTargetReps,
  unfinished,
  WeekDraft,
} from '../log';

const lateralRaise: PlanExercise = validPlan.days[0].exercises[0]; // 3 x 12-15 @ 5kg

const draftWith = (patch: Partial<ExerciseDraft>): ExerciseDraft => ({
  ...emptyExerciseDraft(),
  ...patch,
});

describe('parseTargetReps', () => {
  it('takes the top of a rep range — the number you are aiming at', () => {
    expect(parseTargetReps('12-15')).toBe(15);
  });

  it('handles a single rep target', () => {
    expect(parseTargetReps('10')).toBe(10);
  });

  it('handles timed holds like a plank', () => {
    expect(parseTargetReps('45s')).toBe(45);
  });

  it('returns null when the target is not rep-shaped at all', () => {
    expect(parseTargetReps('to failure')).toBeNull();
  });
});

describe('drafts saved before the Logging screen', () => {
  const stored = (exercise: Record<string, unknown>) =>
    normalizeWeekDraft({ ...emptyWeekDraft(6), exercises: { [exerciseKey(1, 0)]: exercise } } as WeekDraft)
      .exercises[exerciseKey(1, 0)];

  it("reads couldn't complete as an outcome, keeping the sets and the note", () => {
    const sets = [{ weightKg: 60, reps: 8 }];
    expect(
      stored({ sets, completed: false, difficulty: "couldn't complete", notes: 'back tightened' }),
    ).toEqual({ sets, outcome: 'incomplete', notes: 'back tightened' });
  });

  it('reads a ticked completed as the completed outcome', () => {
    expect(stored({ sets: [], completed: true, notes: '' })).toEqual({ sets: [], outcome: 'completed', notes: '' });
  });

  it('keeps how it felt, and drops completed: false', () => {
    expect(stored({ sets: [], completed: false, difficulty: 'hard', notes: '' })).toEqual({
      sets: [],
      difficulty: 'hard',
      notes: '',
    });
  });

  it('keeps everything else it held', () => {
    const at = { firstLoggedAt: 5, restStartedAt: 6, implement: 'dumbbell', romVariant: 'flat' };
    expect(stored({ sets: [], notes: 'x', ...at })).toEqual({ sets: [], notes: 'x', ...at });
  });

  it('leaves a draft already in the new shape as it is', () => {
    const now = { sets: [{ weightKg: 5, reps: 12 }], outcome: 'skipped', difficulty: 'easy', notes: '' };
    expect(stored(now)).toEqual(now);
  });
});

describe('isExerciseComplete', () => {
  it('is done once every planned set is in, or once it has an outcome', () => {
    const three = [1, 2, 3].map(() => ({ weightKg: 5, reps: 12 }));
    expect(isExerciseComplete(lateralRaise, draftWith({ sets: three.slice(0, 2) }))).toBe(false);
    expect(isExerciseComplete(lateralRaise, draftWith({ sets: three }))).toBe(true);
    expect(isExerciseComplete(lateralRaise, draftWith({ outcome: 'skipped' }))).toBe(true);
    expect(isExerciseComplete(lateralRaise, draftWith({ outcome: 'incomplete' }))).toBe(true);
  });
});

describe('isDayComplete', () => {
  const draft = (exercises: WeekDraft['exercises']): WeekDraft => ({
    ...emptyWeekDraft(3),
    exercises,
  });

  it('is false until every exercise in the day is done', () => {
    const d = draft({ [exerciseKey(1, 0)]: draftWith({ outcome: 'completed' }) });
    expect(isDayComplete(validPlan, d, 1)).toBe(false); // day 1 has two exercises
  });

  it('is true once every exercise in the day is completed', () => {
    const d = draft({
      [exerciseKey(1, 0)]: draftWith({ outcome: 'completed' }),
      [exerciseKey(1, 1)]: draftWith({ outcome: 'completed' }),
    });
    expect(isDayComplete(validPlan, d, 1)).toBe(true);
  });

  it('is false for a day with nothing logged at all', () => {
    expect(isDayComplete(validPlan, emptyWeekDraft(3), 2)).toBe(false);
  });

  // The day and its exercise rows must agree about what "done" means: rows tick on
  // `isExerciseComplete` (the flag or every planned set logged) and `isDayComplete`,
  // which `initialDayNumber` reads, uses the same definition.
  const threeSets = [
    { weightKg: 5, reps: 15 },
    { weightKg: 5, reps: 15 },
    { weightKg: 5, reps: 12 },
  ];

  it('is true when every set the plan asked for is logged, with nothing marked completed', () => {
    const d = draft({
      [exerciseKey(1, 0)]: draftWith({ sets: threeSets }),
      [exerciseKey(1, 1)]: draftWith({ sets: threeSets }),
    });
    expect(isDayComplete(validPlan, d, 1)).toBe(true);
  });

  it('is false while one exercise is still short of its target sets', () => {
    const d = draft({
      [exerciseKey(1, 0)]: draftWith({ sets: threeSets }),
      [exerciseKey(1, 1)]: draftWith({ sets: threeSets.slice(0, 2) }),
    });
    expect(isDayComplete(validPlan, d, 1)).toBe(false);
  });

  // The flag still stands on its own — that is how an exercise done *without*
  // numbers gets recorded, which the Log schema names `completedWithoutSets`.
  it('still accepts the flag alone, for work done without numbers', () => {
    const d = draft({
      [exerciseKey(1, 0)]: draftWith({ sets: threeSets }),
      [exerciseKey(1, 1)]: draftWith({ outcome: 'completed' }),
    });
    expect(isDayComplete(validPlan, d, 1)).toBe(true);
  });
});

describe('findMissingDifficulty', () => {
  const draft = (exercises: WeekDraft['exercises']): WeekDraft => ({
    ...emptyWeekDraft(3),
    exercises,
  });

  it('flags an exercise with logged sets but no difficulty rating', () => {
    const d = draft({
      [exerciseKey(1, 0)]: draftWith({ sets: [{ weightKg: 5, reps: 15 }] }),
    });
    const missing = findMissingDifficulty(validPlan, d);
    expect(missing).toEqual([
      { dayNumber: 1, exerciseIndex: 0, patternId: validPlan.days[0].exercises[0].patternId },
    ]);
  });

  it('is clean once a difficulty is set', () => {
    const d = draft({
      [exerciseKey(1, 0)]: draftWith({ sets: [{ weightKg: 5, reps: 15 }], difficulty: 'moderate' }),
    });
    expect(findMissingDifficulty(validPlan, d)).toEqual([]);
  });

  it('does not flag an exercise with no sets logged at all', () => {
    const d = draft({ [exerciseKey(1, 0)]: draftWith({ notes: 'skipped, sore' }) });
    expect(findMissingDifficulty(validPlan, d)).toEqual([]);
  });
});

describe('buildLogJson', () => {
  it('produces JSON that validates against the Log schema', () => {
    const draft: WeekDraft = {
      ...emptyWeekDraft(3),
      bodyweightKg: 90.2,
      generalNotes: 'Sleep was bad on Wednesday.',
      exercises: {
        [exerciseKey(1, 0)]: draftWith({
          sets: [
            { weightKg: 5, reps: 15 },
            { weightKg: 5, reps: 13 },
          ],
          outcome: 'completed',
          difficulty: 'moderate',
        }),
      },
    };

    const log = buildLogJson(validPlan, draft, '2026-08-02');

    expect(LogSchema.safeParse(log).success).toBe(true);
    expect(log.week).toBe(3);
    expect(log.loggedAt).toBe('2026-08-02');
    expect(log.bodyweightKg).toBe(90.2);
  });

  describe('an exercise marked done with nothing logged against it', () => {
    // `outcome: 'completed'` with `setsLogged: []` and the work described in `notes` as
    // prose. Progression reads `setsLogged`, so the exposure would be invisible while
    // the day reads as finished.

    it('says so explicitly, instead of looking like a lift that produced no numbers', () => {
      const draft: WeekDraft = {
        ...emptyWeekDraft(3),
        exercises: {
          [exerciseKey(1, 0)]: draftWith({ sets: [], outcome: 'completed', notes: 'did these on the machine' }),
        },
      };

      const log = buildLogJson(validPlan, draft, '2026-08-02');
      const exercise = log.days[0].exercises[0];

      expect(exercise.completed).toBe(true);
      expect(exercise.setsLogged).toEqual([]);
      expect(exercise.completedWithoutSets).toBe(true);
      expect(LogSchema.safeParse(log).success).toBe(true);
    });

    it('stays absent when sets were logged, so it only ever means the one thing', () => {
      const draft: WeekDraft = {
        ...emptyWeekDraft(3),
        exercises: {
          [exerciseKey(1, 0)]: draftWith({ sets: [{ weightKg: 5, reps: 12 }], outcome: 'completed' }),
        },
      };

      const exercise = buildLogJson(validPlan, draft, '2026-08-02').days[0].exercises[0];
      expect(exercise.completedWithoutSets).toBeUndefined();
    });

    it('stays absent for an unfinished exercise with no sets', () => {
      // Not completed and not logged is just an exercise you haven't done. Only
      // the *combination* is worth a sentence in the export.
      const draft: WeekDraft = {
        ...emptyWeekDraft(3),
        exercises: {
          [exerciseKey(1, 0)]: draftWith({ sets: [], notes: 'skipped, machine busy' }),
        },
      };

      const exercise = buildLogJson(validPlan, draft, '2026-08-02').days[0].exercises[0];
      expect(exercise.completedWithoutSets).toBeUndefined();
    });
  });

  it('resolves the patternId from the plan by position', () => {
    const draft: WeekDraft = {
      ...emptyWeekDraft(3),
      exercises: {
        [exerciseKey(1, 1)]: draftWith({ sets: [{ weightKg: 22.5, reps: 10 }] }),
      },
    };

    const log = buildLogJson(validPlan, draft, '2026-08-02');
    expect(log.days[0].exercises[0].patternId).toBe('shrug');
  });

  it('omits days you skipped entirely rather than emitting them empty', () => {
    // A missing day reads as "skipped"; an empty day would read as "showed up and
    // did nothing".
    const draft: WeekDraft = {
      ...emptyWeekDraft(3),
      exercises: {
        [exerciseKey(3, 0)]: draftWith({ sets: [{ weightKg: 60, reps: 12 }] }),
      },
    };

    const log = buildLogJson(validPlan, draft, '2026-08-02');

    expect(log.days).toHaveLength(1);
    expect(log.days[0].dayNumber).toBe(3);
  });

  // Without the targets, `[{60,8},{60,7}]` is unreadable: strong against a target of
  // 6, a miss against 10. Progression turns on the comparison, so the Log carries both
  // halves.
  it('carries what the plan asked for alongside what was done', () => {
    const draft: WeekDraft = {
      ...emptyWeekDraft(3),
      exercises: {
        [exerciseKey(3, 0)]: draftWith({
          sets: [
            { weightKg: 60, reps: 8 },
            { weightKg: 60, reps: 7 },
          ],
          difficulty: 'hard',
        }),
      },
    };

    const log = buildLogJson(validPlan, draft, '2026-08-02');
    const legPress = log.days[0].exercises[0];

    expect(LogSchema.safeParse(log).success).toBe(true);
    expect(legPress.patternId).toBe('leg_press');
    expect(legPress.targetSets).toBe(3);
    expect(legPress.targetReps).toBe('10-12');
    expect(legPress.targetWeightKg).toBe(60);
    // 2 of 3 sets, and missed the bottom of the rep range on both
    expect(legPress.setsLogged).toHaveLength(2);
  });

  it('keeps a null target weight null, rather than coercing bodyweight to 0kg', () => {
    const draft: WeekDraft = {
      ...emptyWeekDraft(3),
      exercises: {
        [exerciseKey(3, 1)]: draftWith({ sets: [{ weightKg: 0, reps: 45 }] }),
      },
    };

    const log = buildLogJson(validPlan, draft, '2026-08-02');
    const plank = log.days[0].exercises[0];

    expect(plank.patternId).toBe('plank');
    expect(plank.targetWeightKg).toBeNull();
  });

  // Curls done before rows can make the rows look weak, and nothing else in the log
  // would say so. Plan order is the suggestion; this is what happened.
  it('ranks exercises by when they were actually started, not by plan order', () => {
    const draft: WeekDraft = {
      ...emptyWeekDraft(3),
      exercises: {
        // second in the plan, but trained first — the machine was free
        [exerciseKey(3, 1)]: draftWith({
          sets: [{ weightKg: 0, reps: 45 }],
          firstLoggedAt: 1_000,
        }),
        [exerciseKey(3, 0)]: draftWith({
          sets: [{ weightKg: 60, reps: 10 }],
          firstLoggedAt: 2_000,
        }),
      },
    };

    const log = buildLogJson(validPlan, draft, '2026-08-02');
    const byPattern = Object.fromEntries(
      log.days[0].exercises.map((e) => [e.patternId, e.performedOrder]),
    );

    expect(LogSchema.safeParse(log).success).toBe(true);
    expect(byPattern.plank).toBe(1);
    expect(byPattern.leg_press).toBe(2);
    // the array itself stays in plan order, so nothing downstream shifts
    expect(log.days[0].exercises.map((e) => e.patternId)).toEqual(['leg_press', 'plank']);
  });

  it('leaves performedOrder off an exercise that was noted but never performed', () => {
    const draft: WeekDraft = {
      ...emptyWeekDraft(3),
      exercises: {
        [exerciseKey(3, 0)]: draftWith({ sets: [], notes: 'machine was taken all session' }),
      },
    };

    const log = buildLogJson(validPlan, draft, '2026-08-02');

    expect(log.days[0].exercises[0].performedOrder).toBeUndefined();
    expect(log.days[0].exercises[0].notes).toBe('machine was taken all session');
  });

  it('exports a partial week mid-training', () => {
    const draft: WeekDraft = {
      ...emptyWeekDraft(3),
      exercises: {
        [exerciseKey(1, 0)]: draftWith({ sets: [{ weightKg: 5, reps: 15 }] }),
      },
    };

    const log = buildLogJson(validPlan, draft, '2026-07-13');

    expect(LogSchema.safeParse(log).success).toBe(true);
    expect(log.days[0].exercises[0].completed).toBe(false);
    expect(log.days[0].exercises[0].setsLogged).toHaveLength(1);
  });

  describe('whether a planned exercise reads as finished', () => {
    // Lateral raise is planned for 3 sets. The API and the planner read a row with no
    // outcome from `completed`, so a full exercise must not export as unfinished just
    // because Outcome was never tapped.
    const sets = (n: number) => Array.from({ length: n }, () => ({ weightKg: 5, reps: 12 }));
    const exported = (patch: Partial<ExerciseDraft>) =>
      buildLogJson(validPlan, { ...emptyWeekDraft(3), exercises: { [exerciseKey(1, 0)]: draftWith(patch) } }, '2026-08-02').days[0]
        .exercises[0];

    it('is finished when every target set is logged and no outcome was tapped', () => {
      expect(exported({ sets: sets(3) }).completed).toBe(true);
    });

    it('is finished when more than the target sets are logged and no outcome was tapped', () => {
      expect(exported({ sets: sets(4) }).completed).toBe(true);
    });

    it('is not finished when fewer than the target sets are logged and no outcome was tapped', () => {
      expect(exported({ sets: sets(2) }).completed).toBe(false);
    });

    it('is finished when you tapped completed, even with fewer sets than planned', () => {
      expect(exported({ sets: sets(2), outcome: 'completed' }).completed).toBe(true);
    });

    it("is not finished when you tapped couldn't complete, even with every set logged", () => {
      const exercise = exported({ sets: sets(3), outcome: 'incomplete' });
      expect(exercise.completed).toBe(false);
      expect(exercise.difficulty).toBe("couldn't complete");
    });

    it("keeps how it felt over couldn't complete when both are set", () => {
      const exercise = exported({ sets: sets(3), outcome: 'incomplete', difficulty: 'hard' });
      expect(exercise.completed).toBe(false);
      expect(exercise.difficulty).toBe('hard');
    });

    it('is not finished when you tapped skipped, even with every set logged', () => {
      const exercise = exported({ sets: sets(3), outcome: 'skipped' });
      expect(exercise.completed).toBe(false);
      expect(exercise.difficulty).toBeUndefined();
    });
  });

  // Pain travels as "couldn't complete" plus notes, which works for any joint. The
  // app records it as an outcome; the exported log has always called it a difficulty.
  it('carries a bad exposure through as difficulty plus notes', () => {
    const draft: WeekDraft = {
      ...emptyWeekDraft(3),
      exercises: {
        [exerciseKey(3, 0)]: draftWith({
          sets: [{ weightKg: 60, reps: 8 }],
          outcome: 'incomplete',
          notes: 'sharp pain on the way down, stopped early',
        }),
      },
    };

    const log = buildLogJson(validPlan, draft, '2026-08-02');
    const legPress = log.days[0].exercises[0];

    expect(legPress.patternId).toBe('leg_press');
    expect(legPress.difficulty).toBe("couldn't complete");
    expect(legPress.notes).toBe('sharp pain on the way down, stopped early');
  });

  it('includes an exercise you only left a note on, with no sets', () => {
    const draft: WeekDraft = {
      ...emptyWeekDraft(3),
      exercises: {
        [exerciseKey(2, 0)]: draftWith({ notes: 'Machine was taken, skipped it.' }),
      },
    };

    const log = buildLogJson(validPlan, draft, '2026-08-02');

    expect(log.days).toHaveLength(1);
    expect(log.days[0].exercises[0].notes).toBe('Machine was taken, skipped it.');
    expect(log.days[0].exercises[0].setsLogged).toEqual([]);
  });

  it('drops empty optional fields instead of emitting blank strings', () => {
    const draft: WeekDraft = {
      ...emptyWeekDraft(3),
      exercises: {
        [exerciseKey(1, 0)]: draftWith({ sets: [{ weightKg: 5, reps: 15 }] }),
      },
    };

    const log = buildLogJson(validPlan, draft, '2026-08-02');

    expect(log).not.toHaveProperty('generalNotes');
    expect(log).not.toHaveProperty('bodyweightKg');
    expect(log.days[0].exercises[0]).not.toHaveProperty('notes');
  });

  it('carries the implement and romVariant actually used, when picked', () => {
    const draft: WeekDraft = {
      ...emptyWeekDraft(3),
      exercises: {
        [exerciseKey(3, 0)]: draftWith({
          sets: [{ weightKg: 60, reps: 8 }],
          implement: 'plate_loaded',
          romVariant: 'flat',
        }),
      },
    };

    const log = buildLogJson(validPlan, draft, '2026-08-02');
    const legPress = log.days[0].exercises[0];

    expect(legPress.implement).toBe('plate_loaded');
    expect(legPress.romVariant).toBe('flat');
  });

  it('omits implement and romVariant when nothing was picked', () => {
    const draft: WeekDraft = {
      ...emptyWeekDraft(3),
      exercises: {
        [exerciseKey(1, 0)]: draftWith({ sets: [{ weightKg: 5, reps: 15 }] }),
      },
    };

    const log = buildLogJson(validPlan, draft, '2026-08-02');

    expect(log.days[0].exercises[0]).not.toHaveProperty('implement');
    expect(log.days[0].exercises[0]).not.toHaveProperty('romVariant');
  });
});

describe('ending a day', () => {
  const day1 = validPlan.days[0]; // Lateral Raise and Shrug, 3 sets each
  const week = (exercises: WeekDraft['exercises']): WeekDraft => ({ ...emptyWeekDraft(3), exercises });
  const sets = (n: number) => Array.from({ length: n }, () => ({ weightKg: 5, reps: 12 }));
  const names = (items: { exercise: PlanExercise }[]) => items.map((i) => i.exercise.patternId);

  it('keeps the sets of an exercise not done as couldn\'t finish, and skips one with none', () => {
    const draft = week({ [exerciseKey(1, 0)]: draftWith({ sets: sets(2) }) });
    const left = unfinished(day1, draft);
    expect(names(left.incomplete)).toEqual(['lateral_raise']);
    expect(names(left.skipped)).toEqual(['shrug']);

    const ended = endDay(day1, draft);
    expect(ended.exercises[exerciseKey(1, 0)]).toMatchObject({ outcome: 'incomplete', sets: sets(2) });
    expect(ended.exercises[exerciseKey(1, 1)]).toMatchObject({ outcome: 'skipped', sets: [] });
  });

  it('leaves alone what is done, by an outcome or by every set', () => {
    const draft = week({
      [exerciseKey(1, 0)]: draftWith({ sets: sets(3) }),
      [exerciseKey(1, 1)]: draftWith({ sets: sets(1), outcome: 'incomplete', difficulty: 'hard' }),
    });
    expect(endDay(day1, draft)).toEqual(draft);
  });

  it('leaves an exercise swapped out, and an off-plan one with no set, as they are', () => {
    const base = addOffPlan(addOffPlan(emptyWeekDraft(3), 1, { patternId: 'cable_crunch', insteadOf: 1 }), 1, {
      patternId: 'face_pull',
    });
    const draft = { ...base, exercises: { [exerciseKey(1, 0)]: draftWith({ sets: sets(3) }) } };
    const left = unfinished(day1, draft);
    expect(names(left.unstarted)).toEqual(['cable_crunch', 'face_pull']);
    expect(left.skipped).toEqual([]);
    expect(endDay(day1, draft)).toEqual(draft);
  });

  it('keeps what the lifter wrote on an exercise it skips', () => {
    const draft = week({ [exerciseKey(1, 1)]: draftWith({ notes: 'shoulder twinge' }) });
    expect(endDay(day1, draft).exercises[exerciseKey(1, 1)]).toMatchObject({ outcome: 'skipped', notes: 'shoulder twinge' });
  });
});
