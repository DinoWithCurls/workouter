import { LogSchema } from '@/schema';
import { validPlan } from '@/schema/__fixtures__/plan';
import {
  addOffPlan,
  buildLogJson,
  canRemove,
  canSwap,
  dayItems,
  emptyWeekDraft,
  exerciseKey,
  findMissingDifficulty,
  isDayComplete,
  isExerciseComplete,
  isItemDone,
  normalizeWeekDraft,
  offPlanExercise,
  realItems,
  removeOffPlan,
  type ExerciseDraft,
  type WeekDraft,
} from '../log';

/**
 * Off-plan work in the week's log. Week 3's fixture: day 1 is Lateral Raise (3 sets)
 * and Shrug (3 sets).
 */

const day1 = validPlan.days[0];
const ex = (patch: Partial<ExerciseDraft> = {}): ExerciseDraft => ({ sets: [], notes: '', ...patch });
const set = (weightKg: number, reps: number) => ({ weightKg, reps });
const week = (exercises: WeekDraft['exercises'] = {}, offPlan?: WeekDraft['offPlan']): WeekDraft => ({
  ...emptyWeekDraft(3),
  exercises,
  ...(offPlan ? { offPlan } : {}),
});

describe('addOffPlan', () => {
  it('adds to the end of the day with an id new in the week', () => {
    let d = addOffPlan(week(), 1, { patternId: 'face_pull' });
    d = addOffPlan(d, 2, { patternId: 'bicep_curl' });
    d = addOffPlan(d, 1, { patternId: 'cable_crunch', insteadOf: 1 });
    expect(d.offPlan).toEqual({
      '1': [
        { id: 'x1', patternId: 'face_pull' },
        { id: 'x3', patternId: 'cable_crunch', insteadOf: 1 },
      ],
      '2': [{ id: 'x2', patternId: 'bicep_curl' }],
    });
  });

  it('after one is taken off, a new id never collides with one in use', () => {
    let d = addOffPlan(addOffPlan(week(), 1, { patternId: 'face_pull' }), 1, { patternId: 'shrug' });
    d = removeOffPlan(d, 1, 'x1');
    d = addOffPlan(d, 1, { patternId: 'bicep_curl' });
    expect(d.offPlan?.['1'].map((e) => e.id)).toEqual(['x2', 'x3']);
  });
});

describe('removeOffPlan', () => {
  const d = week(
    { [exerciseKey(1, 'x1')]: ex({ notes: 'busy' }), [exerciseKey(1, 'x2')]: ex({ sets: [set(10, 12)] }) },
    { '1': [{ id: 'x1', patternId: 'face_pull', insteadOf: 0 }, { id: 'x2', patternId: 'shrug' }] },
  );

  it('takes it and its draft off the day', () => {
    const after = removeOffPlan(d, 1, 'x1');
    expect(after.offPlan?.['1'].map((e) => e.id)).toEqual(['x2']);
    expect(after.exercises).not.toHaveProperty(exerciseKey(1, 'x1'));
    // With it goes the swap it stood for.
    expect(dayItems(day1, after)[0].swappedTo).toBeUndefined();
  });

  it('refuses once a set is in: nothing logged is removed this way', () => {
    expect(removeOffPlan(d, 1, 'x2')).toBe(d);
  });

  it('leaves no empty day behind', () => {
    const one = week({}, { '1': [{ id: 'x1', patternId: 'face_pull' }] });
    expect(removeOffPlan(one, 1, 'x1').offPlan).toEqual({});
  });
});

describe('dayItems', () => {
  it("is the plan's exercises, then the off-plan ones in the order added", () => {
    const d = week({}, { '1': [{ id: 'x1', patternId: 'face_pull' }, { id: 'x2', patternId: 'cable_crunch' }] });
    expect(dayItems(day1, d).map((it) => [it.index, it.ref, it.exercise.patternId])).toEqual([
      [0, 0, 'lateral_raise'],
      [1, 1, 'shrug'],
      [2, 'x1', 'face_pull'],
      [3, 'x2', 'cable_crunch'],
    ]);
  });

  it('marks a planned exercise swapped out with the item done instead', () => {
    const d = week({}, { '1': [{ id: 'x1', patternId: 'face_pull' }, { id: 'x2', patternId: 'rear_delt_fly', insteadOf: 1 }] });
    const items = dayItems(day1, d);
    expect(items[1].swappedTo).toBe(3);
    expect(items[0].swappedTo).toBeUndefined();
    expect(realItems(items).map((it) => it.index)).toEqual([0, 2, 3]);
  });

  it('ignores a swap of an exercise the day no longer has', () => {
    const d = week({}, { '1': [{ id: 'x1', patternId: 'face_pull', insteadOf: 9 }] });
    expect(dayItems(day1, d).some((it) => it.swappedTo != null)).toBe(false);
  });
});

describe('offPlanExercise', () => {
  it('has no target, starts reps at 10, and the weight at its last load', () => {
    expect(offPlanExercise({ id: 'x1', patternId: 'face_pull', implement: 'pin_stack', startWeightKg: 15 })).toEqual({
      patternId: 'face_pull',
      targetSets: 0,
      targetReps: '10',
      targetWeightKg: 15,
      restSeconds: 0,
      notes: '',
      implement: 'pin_stack',
    });
  });

  it('is measured in minutes for cardio', () => {
    expect(offPlanExercise({ id: 'x1', patternId: 'elliptical' }).targetReps).toBe('20 min');
  });
});

describe('done, with off-plan work', () => {
  const off = offPlanExercise({ id: 'x1', patternId: 'face_pull' });

  it('an off-plan exercise is done once a set or an outcome is in', () => {
    expect(isExerciseComplete(off, ex())).toBe(false);
    expect(isExerciseComplete(off, ex({ sets: [set(15, 15)] }))).toBe(true);
    expect(isExerciseComplete(off, ex({ outcome: 'skipped' }))).toBe(true);
  });

  it('a swapped-out exercise is done: what replaced it carries the day', () => {
    const d = week(
      { [exerciseKey(1, 0)]: ex({ outcome: 'completed' }) },
      { '1': [{ id: 'x1', patternId: 'rear_delt_fly', insteadOf: 1 }] },
    );
    const items = dayItems(day1, d);
    expect(isItemDone(1, items[1], d)).toBe(true);
    // The replacement isn't done yet, so neither is the day.
    expect(isDayComplete(validPlan, d, 1)).toBe(false);
    const after = { ...d, exercises: { ...d.exercises, [exerciseKey(1, 'x1')]: ex({ sets: [set(25, 15)] }) } };
    expect(isDayComplete(validPlan, after, 1)).toBe(true);
  });

  it('a day with an off-plan exercise added is not done until it is', () => {
    const d = week(
      { [exerciseKey(1, 0)]: ex({ outcome: 'completed' }), [exerciseKey(1, 1)]: ex({ outcome: 'completed' }) },
      { '1': [{ id: 'x1', patternId: 'face_pull' }] },
    );
    expect(isDayComplete(validPlan, d, 1)).toBe(false);
  });
});

describe('canSwap and canRemove', () => {
  const d = week({}, { '1': [{ id: 'x1', patternId: 'face_pull' }, { id: 'x2', patternId: 'cable_crunch', insteadOf: 1 }] });
  const items = dayItems(day1, d);

  it('a planned exercise can be swapped until a set of it is in', () => {
    expect(canSwap(items[0], ex())).toBe(true);
    expect(canSwap(items[0], ex({ sets: [set(5, 15)] }))).toBe(false);
    // Already swapped, or off-plan itself: no.
    expect(canSwap(items[1], ex())).toBe(false);
    expect(canSwap(items[2], ex())).toBe(false);
  });

  it('an off-plan exercise can be removed until a set of it is in', () => {
    expect(canRemove(items[2], ex({ notes: 'x' }))).toBe(true);
    expect(canRemove(items[2], ex({ sets: [set(15, 15)] }))).toBe(false);
    expect(canRemove(items[0], ex())).toBe(false);
  });
});

describe('findMissingDifficulty', () => {
  it('asks for How it felt on off-plan work too, by its place on the day', () => {
    const d = week(
      { [exerciseKey(1, 'x1')]: ex({ sets: [set(15, 15)] }) },
      { '1': [{ id: 'x1', patternId: 'face_pull' }] },
    );
    expect(findMissingDifficulty(validPlan, d)).toEqual([{ dayNumber: 1, exerciseIndex: 2, patternId: 'face_pull' }]);
  });
});

describe('buildLogJson', () => {
  it('exports off-plan work as unplanned, with no target, ranked with the rest', () => {
    const d = week(
      {
        [exerciseKey(1, 0)]: ex({ sets: [set(5, 15)], firstLoggedAt: 2 }),
        [exerciseKey(1, 'x1')]: ex({ sets: [set(15, 15)], difficulty: 'easy', firstLoggedAt: 1 }),
        [exerciseKey(1, 'x2')]: ex(),
      },
      { '1': [{ id: 'x1', patternId: 'face_pull', implement: 'pin_stack' }, { id: 'x2', patternId: 'shrug' }] },
    );
    const log = buildLogJson(validPlan, d, '2026-10-08');
    expect(LogSchema.safeParse(log).success).toBe(true);
    expect(log.days[0].exercises).toEqual([
      expect.objectContaining({ patternId: 'lateral_raise', targetSets: 3, performedOrder: 2, completed: false }),
      {
        patternId: 'face_pull',
        setsLogged: [set(15, 15)],
        unplanned: true,
        completed: true,
        performedOrder: 1,
        difficulty: 'easy',
        implement: 'pin_stack',
      },
    ]);
  });

  it('exports off-plan work with only a note as not finished', () => {
    const d = week(
      { [exerciseKey(1, 'x1')]: ex({ notes: 'machine taken' }) },
      { '1': [{ id: 'x1', patternId: 'face_pull' }] },
    );
    expect(buildLogJson(validPlan, d, '2026-10-08').days[0].exercises).toEqual([
      expect.objectContaining({ patternId: 'face_pull', setsLogged: [], unplanned: true, completed: false }),
    ]);
  });
});

describe('normalizeWeekDraft', () => {
  it('keeps off-plan entries and drops what is not one', () => {
    const raw = {
      ...week(),
      offPlan: {
        '1': [{ id: 'x1', patternId: 'face_pull' }, { patternId: 'no_id' }, null],
        '2': 'garbage',
        '3': [],
      },
    } as unknown as WeekDraft;
    expect(normalizeWeekDraft(raw).offPlan).toEqual({ '1': [{ id: 'x1', patternId: 'face_pull' }] });
  });

  it('leaves a draft with no off-plan work without the field', () => {
    expect(normalizeWeekDraft(week())).not.toHaveProperty('offPlan');
  });
});
