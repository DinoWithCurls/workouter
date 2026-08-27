import { LogSchema, PlanExercise } from '@/schema';
import { validPlan } from '@/schema/__fixtures__/plan';
import {
  buildLogJson,
  emptyExerciseDraft,
  emptyWeekDraft,
  ExerciseDraft,
  exerciseKey,
  findMissingDifficulty,
  isDayComplete,
  parseTargetReps,
  setRowsFor,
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

describe('setRowsFor — extra rows are empty, not logged sets', () => {
  // The bug this replaces: "+ Add set" copied the previous set straight into the
  // log, so an accidental tap recorded a set that was never performed. An extra
  // row must be an *invitation to log*, indistinguishable from a planned row you
  // haven't done yet — and it must not appear in draft.sets until you tap ✓.

  it('adds an unlogged row when you ask for one beyond the plan', () => {
    const rows = setRowsFor(lateralRaise, [], 1);

    expect(rows).toHaveLength(4);
    expect(rows[3].logged).toBe(false);
  });

  it('prefills the extra row from the last real set, like any other row', () => {
    const rows = setRowsFor(lateralRaise, [{ weightKg: 7.5, reps: 12 }], 1);

    expect(rows).toHaveLength(4);
    expect(rows[3]).toEqual({ weightKg: 7.5, reps: 12, logged: false });
  });

  it('does not invent a set: three logged sets plus an extra row is still three sets', () => {
    const logged = [
      { weightKg: 5, reps: 15 },
      { weightKg: 5, reps: 15 },
      { weightKg: 5, reps: 15 },
    ];
    const rows = setRowsFor(lateralRaise, logged, 1);

    expect(rows.filter((r) => r.logged)).toHaveLength(3);
    expect(rows).toHaveLength(4);
  });

  it('ignores a negative extra count rather than dropping planned rows', () => {
    expect(setRowsFor(lateralRaise, [], -2)).toHaveLength(3);
  });
});

describe('setRowsFor — prefill and re-baselining', () => {
  it('prefills every row from the plan target before anything is logged', () => {
    const rows = setRowsFor(lateralRaise, []);

    expect(rows).toHaveLength(3);
    expect(rows.every((r) => r.weightKg === 5 && r.reps === 15)).toBe(true);
    expect(rows.every((r) => r.logged === false)).toBe(true);
  });

  it('leaves the remaining rows on target when a set is logged exactly as planned', () => {
    const rows = setRowsFor(lateralRaise, [{ weightKg: 5, reps: 15 }]);

    expect(rows[0]).toEqual({ weightKg: 5, reps: 15, logged: true });
    expect(rows[1]).toEqual({ weightKg: 5, reps: 15, logged: false });
    expect(rows[2]).toEqual({ weightKg: 5, reps: 15, logged: false });
  });

  it('re-baselines the remaining rows when you go heavier than the plan', () => {
    // Planned 5kg, actually pressed 7.5kg — the rest of the exercise should now
    // expect 7.5kg, not keep suggesting the 5kg the plan hoped for.
    const rows = setRowsFor(lateralRaise, [{ weightKg: 7.5, reps: 12 }]);

    expect(rows[0]).toEqual({ weightKg: 7.5, reps: 12, logged: true });
    expect(rows[1]).toEqual({ weightKg: 7.5, reps: 12, logged: false });
    expect(rows[2]).toEqual({ weightKg: 7.5, reps: 12, logged: false });
  });

  it('re-baselines downward when you go under the plan', () => {
    const rows = setRowsFor(lateralRaise, [{ weightKg: 4, reps: 10 }]);

    expect(rows[1]).toEqual({ weightKg: 4, reps: 10, logged: false });
    expect(rows[2]).toEqual({ weightKg: 4, reps: 10, logged: false });
  });

  it('always baselines off the most recent set, not the first', () => {
    const rows = setRowsFor(lateralRaise, [
      { weightKg: 7.5, reps: 15 },
      { weightKg: 7.5, reps: 11 }, // fatigue set in
    ]);

    expect(rows[2]).toEqual({ weightKg: 7.5, reps: 11, logged: false });
  });

  it('grows past the planned set count when you do extra sets', () => {
    const rows = setRowsFor(lateralRaise, [
      { weightKg: 5, reps: 15 },
      { weightKg: 5, reps: 15 },
      { weightKg: 5, reps: 15 },
      { weightKg: 5, reps: 12 },
    ]);

    expect(rows).toHaveLength(4);
    expect(rows.every((r) => r.logged)).toBe(true);
  });

  it('prefills bodyweight movements at zero rather than NaN', () => {
    const plank: PlanExercise = validPlan.days[2].exercises[1]; // null weight, "45s"
    const rows = setRowsFor(plank, []);

    expect(rows[0]).toEqual({ weightKg: 0, reps: 45, logged: false });
  });
});

describe('isDayComplete', () => {
  const draft = (exercises: WeekDraft['exercises']): WeekDraft => ({
    ...emptyWeekDraft(3),
    exercises,
  });

  it('is false until every exercise in the day is done', () => {
    const d = draft({ [exerciseKey(1, 0)]: draftWith({ completed: true }) });
    expect(isDayComplete(validPlan, d, 1)).toBe(false); // day 1 has two exercises
  });

  it('is true once every exercise in the day is completed', () => {
    const d = draft({
      [exerciseKey(1, 0)]: draftWith({ completed: true }),
      [exerciseKey(1, 1)]: draftWith({ completed: true }),
    });
    expect(isDayComplete(validPlan, d, 1)).toBe(true);
  });

  it('is false for a day with nothing logged at all', () => {
    expect(isDayComplete(validPlan, emptyWeekDraft(3), 2)).toBe(false);
  });

  // The day and the exercise rows above it have to agree about what "done" means.
  // They did not: the rows tick on `isExerciseComplete` (the flag *or* every
  // planned set logged) while this asked for the flag alone, so a fully logged day
  // rendered a column of ✓ under a day that claimed to be unfinished — and
  // `initialDayNumber` reads this, so the app reopened on it the next morning.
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
      [exerciseKey(1, 1)]: draftWith({ completed: true }),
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
          completed: true,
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
    // Week 2 exported three of these: `completed: true`, `setsLogged: []`, and the
    // actual work sitting in `notes` as prose. Progression reads `setsLogged`, so
    // the exposures were invisible while the day still read as finished.

    it('says so explicitly, instead of looking like a lift that produced no numbers', () => {
      const draft: WeekDraft = {
        ...emptyWeekDraft(3),
        exercises: {
          [exerciseKey(1, 0)]: draftWith({ sets: [], completed: true, notes: 'did these on the machine' }),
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
          [exerciseKey(1, 0)]: draftWith({ sets: [{ weightKg: 5, reps: 12 }], completed: true }),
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
          [exerciseKey(1, 0)]: draftWith({ sets: [], completed: false, notes: 'skipped, machine busy' }),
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
    // The skill reads a missing day as "skipped". An empty day would read as
    // "showed up and did nothing", which is a different and wrong story.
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

  // Without the targets, `[{60,8},{60,7}]` is unreadable: strong against a target
  // of 6, a miss against 10. The coach's whole progression rule turns on the
  // comparison, so the Log has to carry both halves of it.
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
    // he did 2 of 3 sets, and missed the bottom of the rep range on both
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

  // The lesson this encodes: curls done before rows made the rows look weak, and
  // nothing in the log could say so. Plan order is the suggestion; this is what
  // happened.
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

  // Pain used to ride out on a dedicated `kneePain` boolean. It now travels as
  // difficulty + notes, which is what the skill keys deloads off — and unlike a
  // knee-shaped field, it works for a shoulder or a lower back too.
  it('carries a bad exposure through as difficulty plus notes', () => {
    const draft: WeekDraft = {
      ...emptyWeekDraft(3),
      exercises: {
        [exerciseKey(3, 0)]: draftWith({
          sets: [{ weightKg: 60, reps: 8 }],
          difficulty: "couldn't complete",
          notes: 'knee hurt on the way down, stopped early',
        }),
      },
    };

    const log = buildLogJson(validPlan, draft, '2026-08-02');
    const legPress = log.days[0].exercises[0];

    expect(legPress.patternId).toBe('leg_press');
    expect(legPress.difficulty).toBe("couldn't complete");
    expect(legPress.notes).toBe('knee hurt on the way down, stopped early');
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
