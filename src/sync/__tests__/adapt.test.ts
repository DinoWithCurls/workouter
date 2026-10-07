import { DayLog, DayPlan, Week } from '@/api/schema';
import { emptyWeekDraft, exerciseKey, type WeekDraft } from '@/store/log';
import { draftFromLog, toDayLog, toPlan } from '../adapt';

const week: Week = { week: 6, phase: 'build', days: [] };

const plan: DayPlan = {
  day: 2,
  label: 'Pull',
  generatedAt: '2026-10-05',
  source: 'generated',
  exercises: [
    { slotId: 's1', patternId: 'lat_pulldown', targetSets: 3, targetReps: '10-12', targetWeightKg: 30, restSeconds: 90, implement: 'pin_stack' },
    { slotId: 's2', patternId: 'dead_hang', targetSets: 2, targetReps: '30s', targetWeightKg: null },
  ],
};

const draftWith = (exercises: WeekDraft['exercises']): WeekDraft => ({ ...emptyWeekDraft(6), exercises });

describe('toPlan', () => {
  it('draws the planned days in order, in the shape the screens take', () => {
    const day1: DayPlan = { ...plan, day: 1, label: 'Push', generatedAt: '2026-10-04' };
    const p = toPlan(week, [plan, day1]);
    expect(p.days.map((d) => d.dayNumber)).toEqual([1, 2]);
    expect(p.generatedAt).toBe('2026-10-05');
    expect(p.days[1].exercises[1]).toEqual({
      patternId: 'dead_hang',
      targetSets: 2,
      targetReps: '30s',
      targetWeightKg: null,
      restSeconds: 0,
      notes: '',
    });
  });

  it('drops an implement this build does not know, rather than the exercise', () => {
    const p = toPlan(week, [{ ...plan, exercises: [{ ...plan.exercises[0], implement: 'hover_bench' }] }]);
    expect(p.days[0].exercises[0]).not.toHaveProperty('implement');
  });
});

describe('toDayLog', () => {
  it('sends each logged exercise against its slot, by position', () => {
    const log = toDayLog(
      plan,
      draftWith({
        [exerciseKey(2, 1)]: { sets: [{ weightKg: 0, reps: 30 }], notes: '', firstLoggedAt: 5 },
        [exerciseKey(2, 0)]: {
          sets: [{ weightKg: 30, reps: 12 }, { weightKg: 30, reps: 12 }, { weightKg: 30, reps: 10 }],
          notes: ' heavy ',
          difficulty: 'hard',
          firstLoggedAt: 9,
        },
      }),
      null,
    );
    expect(log.entries).toEqual([
      {
        slotId: 's1',
        patternId: 'lat_pulldown',
        sets: [{ weightKg: 30, reps: 12 }, { weightKg: 30, reps: 12 }, { weightKg: 30, reps: 10 }],
        outcome: 'completed',
        difficulty: 'hard',
        notes: 'heavy',
        performedOrder: 2,
      },
      // Bodyweight: no weight, not 0 kg. One set of two is not done.
      { slotId: 's2', patternId: 'dead_hang', sets: [{ weightKg: null, reps: 30 }], outcome: 'incomplete', performedOrder: 1 },
    ]);
  });

  it("sends couldn't finish with how it felt, every set in, and reads both back", () => {
    const log = toDayLog(
      plan,
      draftWith({
        [exerciseKey(2, 0)]: {
          sets: [{ weightKg: 30, reps: 6 }, { weightKg: 30, reps: 5 }, { weightKg: 30, reps: 4 }],
          notes: '',
          outcome: 'incomplete',
          difficulty: 'hard',
        },
      }),
      null,
    );
    expect(log.entries[0]).toMatchObject({ outcome: 'incomplete', difficulty: 'hard' });
    expect(draftFromLog(plan, log)[exerciseKey(2, 0)]).toMatchObject({ outcome: 'incomplete', difficulty: 'hard' });
  });

  it('sends a skipped exercise as skipped', () => {
    const log = toDayLog(plan, draftWith({ [exerciseKey(2, 0)]: { sets: [], notes: '', outcome: 'skipped' } }), null);
    expect(log.entries[0]).toMatchObject({ outcome: 'skipped', sets: [] });
  });

  it("keeps what the server has that this phone can't show", () => {
    const server: DayLog = {
      day: 2,
      loggedAt: '2026-10-01',
      notes: 'gym was packed',
      entries: [
        { slotId: 's1', patternId: 'lat_pulldown', sets: [{ weightKg: 25, reps: 10 }], outcome: 'incomplete' },
        { slotId: null, patternId: 'cable_crunch', sets: [{ weightKg: 20, reps: 15 }], outcome: 'completed' },
        { slotId: 'gone', patternId: 'face_pull', sets: [{ weightKg: 10, reps: 15 }], outcome: 'completed' },
      ],
    };
    const log = toDayLog(plan, draftWith({}), server);
    expect(log.loggedAt).toBe('2026-10-01');
    expect(log.notes).toBe('gym was packed');
    expect(log.entries.map((e) => e.patternId)).toEqual(['cable_crunch', 'face_pull']);
  });
});

describe('draftFromLog', () => {
  it('reads a stored day back into the draft, and sends it again unchanged', () => {
    const stored: DayLog = {
      day: 2,
      loggedAt: '2026-10-01',
      entries: [
        { slotId: 's2', patternId: 'dead_hang', sets: [{ weightKg: null, reps: 30 }, { weightKg: null, reps: 25 }], outcome: 'completed', difficulty: 'moderate', performedOrder: 1 },
        { slotId: 's1', patternId: 'lat_pulldown', implement: 'pin_stack', sets: [{ weightKg: 30, reps: 12 }], outcome: 'incomplete', notes: 'elbow', performedOrder: 2 },
      ],
    };
    const exercises = draftFromLog(plan, stored);
    expect(Object.keys(exercises).sort()).toEqual([exerciseKey(2, 0), exerciseKey(2, 1)]);
    expect(exercises[exerciseKey(2, 1)].sets).toEqual([{ weightKg: 0, reps: 30 }, { weightKg: 0, reps: 25 }]);

    const again = toDayLog(plan, draftWith(exercises), stored);
    expect([...again.entries].sort((a, b) => a.patternId.localeCompare(b.patternId))).toEqual(
      [...stored.entries].sort((a, b) => a.patternId.localeCompare(b.patternId)),
    );
  });
});
