import type { Plan, PlanExercise } from '@/schema';
import { emptyWeekDraft, exerciseKey, remapDraftToPlan, type WeekDraft } from '../log';

const exercise = (patternId: string, targetSets = 3): PlanExercise => ({
  patternId,
  targetSets,
  targetReps: '10-12',
  targetWeightKg: 20,
  restSeconds: 60,
  notes: '',
});

const planOf = (...ids: string[]): Plan => ({
  week: 5,
  phase: 'build',
  generatedAt: '2026-08-27',
  coachNotes: '',
  days: [{ dayNumber: 1, label: 'Legs', exercises: ids.map((id) => exercise(id)) }],
});

/** A draft with one identifiable set against the exercise at `index` on day 1. */
function draftAt(index: number, reps: number): WeekDraft {
  const draft = emptyWeekDraft(5);
  draft.exercises[exerciseKey(1, index)] = {
    sets: [{ weightKg: 60, reps }],
    notes: '',
  };
  return draft;
}

const setsAt = (draft: WeekDraft, index: number) => draft.exercises[exerciseKey(1, index)]?.sets;

describe('remapDraftToPlan', () => {
  it('follows a movement that moved to a different slot', () => {
    const previous = planOf('leg_press', 'leg_extension', 'seated_calf_raise');
    const next = planOf('seated_calf_raise', 'leg_press', 'leg_extension');

    // The set was logged against leg_press, which sat first and now sits second.
    const { draft, movedOffPlan } = remapDraftToPlan(previous, next, draftAt(0, 8));

    expect(setsAt(draft, 1)).toEqual([{ weightKg: 60, reps: 8 }]);
    expect(setsAt(draft, 0)).toBeUndefined();
    expect(movedOffPlan).toBe(0);
  });

  /**
   * The case that made the remap necessary: without it, the sets performed on a leg
   * press are exported as sets on whatever replaced it, carrying that exercise's
   * targets, and the Log is perfectly well-formed while describing a lift that never
   * happened. They stay, as what they were: off-plan work on that day.
   */
  it('keeps a log as off-plan work rather than reattaching it to the movement that replaced it', () => {
    const previous = planOf('leg_press', 'plank');
    const next = planOf('hack_squat', 'plank');
    const before = draftAt(0, 8);
    before.exercises[exerciseKey(1, 0)] = {
      sets: [{ weightKg: 60, reps: 8 }, { weightKg: 65, reps: 6 }],
      notes: 'felt the knee',
      difficulty: 'hard',
      outcome: 'incomplete',
      implement: 'plate_loaded',
      firstLoggedAt: 1000,
    };

    const { draft, movedOffPlan } = remapDraftToPlan(previous, next, before);

    // Not on the hack squat's slot...
    expect(setsAt(draft, 0)).toBeUndefined();
    // ...but on the day, off-plan, with everything it had.
    expect(draft.offPlan).toEqual({ '1': [{ id: 'x1', patternId: 'leg_press', implement: 'plate_loaded', startWeightKg: 65 }] });
    expect(draft.exercises[exerciseKey(1, 'x1')]).toEqual(before.exercises[exerciseKey(1, 0)]);
    expect(movedOffPlan).toBe(1);
  });

  it('gives each carried exercise an id no other off-plan exercise in the week has', () => {
    const previous: Plan = {
      ...planOf('leg_press', 'plank'),
      days: [
        { dayNumber: 1, label: 'Legs', exercises: [exercise('leg_press'), exercise('plank')] },
        { dayNumber: 2, label: 'Pull', exercises: [exercise('lat_pulldown')] },
      ],
    };
    const next: Plan = {
      ...previous,
      days: [
        { dayNumber: 1, label: 'Legs', exercises: [exercise('hack_squat')] },
        { dayNumber: 2, label: 'Pull', exercises: [exercise('seated_row')] },
      ],
    };
    const draft = emptyWeekDraft(5);
    draft.exercises[exerciseKey(1, 0)] = { sets: [{ weightKg: 60, reps: 8 }], notes: '' };
    draft.exercises[exerciseKey(1, 1)] = { sets: [{ weightKg: 0, reps: 30 }], notes: '' };
    draft.exercises[exerciseKey(2, 0)] = { sets: [{ weightKg: 40, reps: 10 }], notes: '' };
    // Already off-plan work in the week, which holds x1.
    draft.exercises[exerciseKey(2, 'x1')] = { sets: [{ weightKg: 5, reps: 12 }], notes: '' };
    draft.offPlan = { '2': [{ id: 'x1', patternId: 'lateral_raise' }] };

    const { draft: remapped, movedOffPlan } = remapDraftToPlan(previous, next, draft);

    const ids = Object.values(remapped.offPlan ?? {}).flatMap((entries) => entries.map((e) => e.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(4);
    expect(movedOffPlan).toBe(3);
    // Every set is still somewhere on its day.
    const total = Object.values(remapped.exercises).reduce((n, d) => n + d.sets.length, 0);
    expect(total).toBe(4);
  });

  it('keeps a note on a gone movement even with no sets', () => {
    const previous = planOf('leg_press', 'plank');
    const next = planOf('hack_squat', 'plank');
    const before = emptyWeekDraft(5);
    before.exercises[exerciseKey(1, 0)] = { sets: [], notes: 'machine was broken' };

    const { draft, movedOffPlan } = remapDraftToPlan(previous, next, before);

    expect(draft.exercises[exerciseKey(1, 'x1')].notes).toBe('machine was broken');
    expect(movedOffPlan).toBe(1);
  });

  it('drops an entry with nothing in it, and one that was only skipped', () => {
    const previous = planOf('leg_press', 'plank', 'calf_raise');
    const next = planOf('hack_squat');
    const before = emptyWeekDraft(5);
    before.exercises[exerciseKey(1, 0)] = { sets: [], notes: '  ' };
    before.exercises[exerciseKey(1, 1)] = { sets: [], outcome: 'skipped', notes: '' };

    const { draft, movedOffPlan } = remapDraftToPlan(previous, next, before);

    expect(draft.offPlan).toBeUndefined();
    expect(draft.exercises).toEqual({});
    expect(movedOffPlan).toBe(0);
  });

  it('keeps everything when the plan is corrected without moving anything', () => {
    const previous = planOf('leg_press', 'plank');
    const next = planOf('leg_press', 'plank');
    next.days[0].exercises[0].targetWeightKg = 85; // the typo'd load, fixed

    const { draft, movedOffPlan } = remapDraftToPlan(previous, next, draftAt(0, 8));

    expect(setsAt(draft, 0)).toEqual([{ weightKg: 60, reps: 8 }]);
    expect(movedOffPlan).toBe(0);
  });

  /**
   * A day may prescribe the same movement twice — a heavy and a light exposure.
   * Those are separate slots with separate logs, so matching on `patternId` alone
   * would collapse them onto each other.
   */
  it('keeps repeated movements in the same order they were logged', () => {
    const previous = planOf('leg_press', 'plank', 'leg_press');
    const next = planOf('plank', 'leg_press', 'leg_press');

    const draft = emptyWeekDraft(5);
    draft.exercises[exerciseKey(1, 0)] = { sets: [{ weightKg: 60, reps: 5 }], notes: '' };
    draft.exercises[exerciseKey(1, 2)] = { sets: [{ weightKg: 40, reps: 15 }], notes: '' };

    const remapped = remapDraftToPlan(previous, next, draft).draft;

    // First leg_press -> first leg_press in the new day (index 1), second -> 2.
    expect(setsAt(remapped, 1)).toEqual([{ weightKg: 60, reps: 5 }]);
    expect(setsAt(remapped, 2)).toEqual([{ weightKg: 40, reps: 15 }]);
  });

  it('does not carry a slot nothing was logged against', () => {
    const previous = planOf('leg_press', 'plank');
    const next = planOf('leg_press');

    // Nothing was ever logged against the plank, so removing it loses nothing.
    const { movedOffPlan } = remapDraftToPlan(previous, next, draftAt(0, 8));

    expect(movedOffPlan).toBe(0);
  });

  it('leaves week-level fields alone', () => {
    const previous = planOf('leg_press');
    const next = planOf('leg_press');
    const draft = { ...draftAt(0, 8), bodyweightKg: 91, generalNotes: 'felt strong' };

    const remapped = remapDraftToPlan(previous, next, draft).draft;

    expect(remapped.bodyweightKg).toBe(91);
    expect(remapped.generalNotes).toBe('felt strong');
    expect(remapped.week).toBe(5);
  });

  it('carries off-plan work across as it is, and re-points a swap by movement', () => {
    const previous = planOf('leg_press', 'plank', 'calf_raise');
    const next = planOf('plank', 'leg_press');
    const draft: WeekDraft = {
      ...emptyWeekDraft(5),
      exercises: {
        [exerciseKey(1, 'x1')]: { sets: [{ weightKg: 30, reps: 12 }], notes: '' },
        [exerciseKey(1, 'x2')]: { sets: [{ weightKg: 20, reps: 15 }], notes: '' },
      },
      offPlan: {
        '1': [
          { id: 'x1', patternId: 'hack_squat', insteadOf: 0 },
          // Done instead of calf raise, which the new day no longer has.
          { id: 'x2', patternId: 'seated_calf_raise', insteadOf: 2 },
        ],
      },
    };
    const { draft: remapped, movedOffPlan } = remapDraftToPlan(previous, next, draft);
    expect(remapped.offPlan).toEqual({
      '1': [
        { id: 'x1', patternId: 'hack_squat', insteadOf: 1 },
        { id: 'x2', patternId: 'seated_calf_raise' },
      ],
    });
    expect(remapped.exercises[exerciseKey(1, 'x1')].sets).toEqual([{ weightKg: 30, reps: 12 }]);
    expect(remapped.exercises[exerciseKey(1, 'x2')].sets).toEqual([{ weightKg: 20, reps: 15 }]);
    expect(movedOffPlan).toBe(0);
  });
});
