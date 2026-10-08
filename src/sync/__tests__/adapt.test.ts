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
    expect(draftFromLog(plan, log).exercises[exerciseKey(2, 0)]).toMatchObject({ outcome: 'incomplete', difficulty: 'hard' });
  });

  it('sends a skipped exercise as skipped', () => {
    const log = toDayLog(plan, draftWith({ [exerciseKey(2, 0)]: { sets: [], notes: '', outcome: 'skipped' } }), null);
    expect(log.entries[0]).toMatchObject({ outcome: 'skipped', sets: [] });
  });

  it("keeps the server's entries for slots no longer planned; off-plan work is the phone's", () => {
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
    // The phone read the server's off-plan work in when it got the day, so what it
    // sends is what it has now: one taken off the day stays off.
    expect(log.entries.map((e) => e.patternId)).toEqual(['face_pull']);
  });

  it('sends off-plan work without a slot, and a swap with the slot it replaced', () => {
    const d: WeekDraft = {
      ...draftWith({
        [exerciseKey(2, 0)]: { sets: [{ weightKg: 30, reps: 12 }], notes: '', firstLoggedAt: 1 },
        [exerciseKey(2, 'x1')]: { sets: [{ weightKg: 15, reps: 15 }, { weightKg: 15, reps: 14 }], notes: '', firstLoggedAt: 2 },
        [exerciseKey(2, 'x2')]: { sets: [{ weightKg: 0, reps: 10 }], notes: '', difficulty: 'easy', firstLoggedAt: 3 },
      }),
      offPlan: {
        '2': [
          { id: 'x1', patternId: 'face_pull', implement: 'pin_stack' },
          { id: 'x2', patternId: 'pull_up', implement: 'bodyweight', insteadOf: 1 },
          // Added and never logged: nothing to send.
          { id: 'x3', patternId: 'shrug' },
        ],
      },
    };
    const log = toDayLog(plan, d, null);
    expect(log.entries).toEqual([
      expect.objectContaining({ slotId: 's1', patternId: 'lat_pulldown', performedOrder: 1 }),
      {
        slotId: null,
        patternId: 'face_pull',
        implement: 'pin_stack',
        sets: [{ weightKg: 15, reps: 15 }, { weightKg: 15, reps: 14 }],
        outcome: 'completed',
        performedOrder: 2,
      },
      {
        slotId: null,
        insteadOf: 's2',
        patternId: 'pull_up',
        implement: 'bodyweight',
        // Bodyweight off-plan too: no weight, not 0 kg.
        sets: [{ weightKg: null, reps: 10 }],
        outcome: 'completed',
        difficulty: 'easy',
        performedOrder: 3,
      },
    ]);
  });

  it('an off-plan exercise with only a note is sent as skipped, which takes no sets', () => {
    const d: WeekDraft = {
      ...draftWith({ [exerciseKey(2, 'x1')]: { sets: [], notes: 'machine broken' } }),
      offPlan: { '2': [{ id: 'x1', patternId: 'face_pull' }] },
    };
    expect(toDayLog(plan, d, null).entries).toEqual([
      { slotId: null, patternId: 'face_pull', sets: [], outcome: 'skipped', notes: 'machine broken' },
    ]);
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
    const { exercises, offPlan } = draftFromLog(plan, stored);
    expect(offPlan).toEqual([]);
    expect(Object.keys(exercises).sort()).toEqual([exerciseKey(2, 0), exerciseKey(2, 1)]);
    expect(exercises[exerciseKey(2, 1)].sets).toEqual([{ weightKg: 0, reps: 30 }, { weightKg: 0, reps: 25 }]);

    const again = toDayLog(plan, draftWith(exercises), stored);
    expect([...again.entries].sort((a, b) => a.patternId.localeCompare(b.patternId))).toEqual(
      [...stored.entries].sort((a, b) => a.patternId.localeCompare(b.patternId)),
    );
  });

  it('reads off-plan work and swaps back, and sends them again unchanged', () => {
    const stored: DayLog = {
      day: 2,
      loggedAt: '2026-10-01',
      entries: [
        { slotId: 's1', patternId: 'lat_pulldown', sets: [{ weightKg: 30, reps: 12 }], outcome: 'incomplete', performedOrder: 1 },
        { slotId: null, insteadOf: 's2', patternId: 'pull_up', implement: 'bodyweight', sets: [{ weightKg: null, reps: 8 }], outcome: 'completed', performedOrder: 2 },
        { slotId: null, patternId: 'face_pull', sets: [{ weightKg: 15, reps: 15 }], outcome: 'completed', difficulty: 'easy', performedOrder: 3 },
      ],
    };
    const { exercises, offPlan } = draftFromLog(plan, stored);
    expect(offPlan).toEqual([
      { id: 'x1', patternId: 'pull_up', implement: 'bodyweight', insteadOf: 1 },
      { id: 'x2', patternId: 'face_pull' },
    ]);
    expect(exercises[exerciseKey(2, 'x2')]).toMatchObject({ sets: [{ weightKg: 15, reps: 15 }], difficulty: 'easy' });

    const again = toDayLog(plan, { ...draftWith(exercises), offPlan: { '2': offPlan } }, stored);
    expect(again.entries).toEqual(stored.entries);
  });

  it('a swap of a slot no longer planned reads back as plain off-plan work', () => {
    const stored: DayLog = {
      day: 2,
      entries: [{ slotId: null, insteadOf: 'gone', patternId: 'face_pull', sets: [{ weightKg: 15, reps: 15 }], outcome: 'completed' }],
    };
    expect(draftFromLog(plan, stored).offPlan).toEqual([{ id: 'x1', patternId: 'face_pull' }]);
  });
});
