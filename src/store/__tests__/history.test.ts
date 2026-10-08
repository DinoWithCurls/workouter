import type { DayLog, DayPlan, LogEntry } from '@/api/schema';

import { historyDay, historyWeeks, weekLine } from '../history';

const row = (week: number, planDays: number, trainedDays: number, sets: number, phase = 'build') => ({
  week,
  planDays,
  trainedDays,
  sets,
  phase,
});

describe('weekLine', () => {
  it('counts days trained of days planned, and sets', () => {
    expect(weekLine(row(7, 6, 5, 92))).toBe('5 of 6 days trained · 92 sets');
    expect(weekLine(row(8, 1, 0, 0))).toBe('0 of 1 day trained · 0 sets');
    expect(weekLine(row(8, 6, 1, 1))).toBe('1 of 6 days trained · 1 set');
  });

  it('counts what was trained when the week has no plan', () => {
    expect(weekLine(row(4, 0, 1, 12))).toBe('1 day trained · 12 sets');
  });
});

describe('historyWeeks', () => {
  it('lists newest first and tags the week the Week tab shows', () => {
    const weeks = { weeks: [row(5, 6, 3, 45, 'ease'), row(7, 6, 0, 0), row(6, 6, 6, 83)] };
    expect(historyWeeks(weeks, 7)).toEqual([
      { week: 7, phase: 'build', line: '0 of 6 days trained · 0 sets', current: true },
      { week: 6, phase: 'build', line: '6 of 6 days trained · 83 sets', current: false },
      { week: 5, phase: 'ease', line: '3 of 6 days trained · 45 sets', current: false },
    ]);
  });

  it('is empty before the server has answered', () => {
    expect(historyWeeks(undefined, undefined)).toEqual([]);
  });
});

/* --------------------------------------------------------------- one day */

const plan: DayPlan = {
  day: 2,
  label: 'Pull',
  source: 'generated',
  exercises: [
    { slotId: 'a', patternId: 'lat_pulldown', targetSets: 3, targetReps: '8-12', targetWeightKg: 45 },
    { slotId: 'b', patternId: 'seated_cable_row', targetSets: 3, targetReps: '8-12', targetWeightKg: 40 },
    { slotId: 'c', patternId: 'face_pull', targetSets: 3, targetReps: '12-15', targetWeightKg: 20 },
    { slotId: 'd', patternId: 'plank', targetSets: 3, targetReps: '45s', targetWeightKg: null },
  ],
};

const entry = (e: Partial<LogEntry> & Pick<LogEntry, 'patternId'>): LogEntry => ({
  slotId: null,
  sets: [],
  outcome: 'completed',
  ...e,
});
const log = (entries: LogEntry[]): DayLog => ({ day: 2, entries });

describe('historyDay', () => {
  it('says a day with no plan and no log is not planned, and a planned one with no log is not logged', () => {
    expect(historyDay(null, null)).toEqual({ kind: 'empty', text: 'Not planned' });
    expect(historyDay(plan, null)).toEqual({ kind: 'empty', text: 'Not logged' });
    expect(historyDay(plan, log([]))).toEqual({ kind: 'empty', text: 'Not logged' });
  });

  it('puts what was done beside each planned exercise, and the plan under it', () => {
    const day = historyDay(
      plan,
      log([
        entry({ slotId: 'a', patternId: 'lat_pulldown', sets: [{ weightKg: 45, reps: 11 }, { weightKg: 45, reps: 10 }, { weightKg: 45, reps: 9 }] }),
        entry({ slotId: 'b', patternId: 'seated_cable_row', sets: [{ weightKg: 40, reps: 8 }], outcome: 'incomplete' }),
        entry({ slotId: 'd', patternId: 'plank', sets: [{ weightKg: null, reps: 45 }, { weightKg: null, reps: 40 }] }),
      ]),
    );
    expect(day).toEqual({
      kind: 'rows',
      rows: [
        { name: 'Lat Pulldown', plan: '3 × 8–12 @ 45', done: '45×11  45×10  45×9', tone: 'ink' },
        { name: 'Seated Cable Row', plan: '3 × 8–12 @ 40 · couldn’t finish', done: '40×8', tone: 'ink' },
        { name: 'Face Pull', plan: '3 × 12–15 @ 20', done: 'not logged', tone: 'faint' },
        { name: 'Plank', plan: '3 × 45s', done: '45s  40s', tone: 'ink' },
      ],
    });
  });

  it('says skipped, couldn’t finish, and swapped, and lists off-plan work after the plan', () => {
    const day = historyDay(
      plan,
      log([
        entry({ slotId: 'a', patternId: 'lat_pulldown', outcome: 'skipped' }),
        entry({ slotId: 'b', patternId: 'seated_cable_row', outcome: 'incomplete' }),
        entry({ patternId: 'single_arm_row', insteadOf: 'c', sets: [{ weightKg: 20, reps: 12 }] }),
        entry({ patternId: 'treadmill_incline_walk', sets: [{ weightKg: null, reps: 20 }] }),
      ]),
    );
    expect(day.kind === 'rows' && day.rows).toEqual([
      { name: 'Lat Pulldown', plan: '3 × 8–12 @ 45', done: 'skipped', tone: 'muted' },
      { name: 'Seated Cable Row', plan: '3 × 8–12 @ 40', done: 'couldn’t finish', tone: 'muted' },
      { name: 'Face Pull', plan: '3 × 12–15 @ 20', done: 'swapped for Single-Arm Row', tone: 'muted' },
      { name: 'Plank', plan: '3 × 45s', done: 'not logged', tone: 'faint' },
      { name: 'Single-Arm Row', plan: 'off-plan · instead of Face Pull', done: '20×12', tone: 'changed' },
      { name: 'Incline Treadmill Walk', plan: 'off-plan', done: '20 min', tone: 'changed' },
    ]);
  });

  it('reads a cardio block done without sets as done', () => {
    const cardio: DayPlan = {
      ...plan,
      exercises: [{ slotId: 'w', patternId: 'treadmill_incline_walk', targetSets: 1, targetReps: '20min', targetWeightKg: null }],
    };
    const day = historyDay(cardio, log([entry({ slotId: 'w', patternId: 'treadmill_incline_walk' })]));
    expect(day.kind === 'rows' && day.rows[0]).toMatchObject({ done: 'done', tone: 'ink' });
  });

  it('shows a day logged with no plan as off-plan work', () => {
    const day = historyDay(null, log([entry({ patternId: 'face_pull', sets: [{ weightKg: 20, reps: 15 }] })]));
    expect(day).toEqual({ kind: 'rows', rows: [{ name: 'Face Pull', plan: 'off-plan', done: '20×15', tone: 'changed' }] });
  });

  it('shows sets by what was logged: weights on a movement the library doesn’t know, reps alone at bodyweight', () => {
    const old: DayPlan = {
      ...plan,
      exercises: [
        { slotId: 'x', patternId: 'leg_curl', targetSets: 3, targetReps: '12-15', targetWeightKg: null },
        { slotId: 'y', patternId: 'hanging_knee_raise', targetSets: 3, targetReps: '12-15', targetWeightKg: 0 },
      ],
    };
    const day = historyDay(
      old,
      log([
        entry({ slotId: 'x', patternId: 'leg_curl', sets: [{ weightKg: 20, reps: 20 }, { weightKg: 30, reps: 20 }] }),
        entry({ slotId: 'y', patternId: 'hanging_knee_raise', sets: [{ weightKg: 0, reps: 12 }, { weightKg: 5, reps: 10 }] }),
      ]),
    );
    expect(day.kind === 'rows' && day.rows).toEqual([
      { name: 'Leg curl', plan: '3 × 12–15', done: '20×20  30×20', tone: 'ink' },
      { name: 'Hanging Knee Raise', plan: '3 × 12–15', done: '12  5×10', tone: 'ink' },
    ]);
  });

  it('says no sets were logged on an exercise ticked done without them, and shows his note', () => {
    const day = historyDay(
      plan,
      log([
        entry({ slotId: 'a', patternId: 'lat_pulldown', notes: 'machine taken, did something else' }),
        entry({ slotId: 'b', patternId: 'seated_cable_row', outcome: 'skipped', notes: 'out of time' }),
        entry({ patternId: 'face_pull' }),
      ]),
    );
    expect(day.kind === 'rows' && day.rows).toEqual([
      { name: 'Lat Pulldown', plan: '3 × 8–12 @ 45', done: 'no sets logged', tone: 'muted', note: 'machine taken, did something else' },
      { name: 'Seated Cable Row', plan: '3 × 8–12 @ 40', done: 'skipped', tone: 'muted', note: 'out of time' },
      { name: 'Face Pull', plan: '3 × 12–15 @ 20', done: 'not logged', tone: 'faint' },
      { name: 'Plank', plan: '3 × 45s', done: 'not logged', tone: 'faint' },
      { name: 'Face Pull', plan: 'off-plan', done: 'no sets logged', tone: 'muted' },
    ]);
  });
});
