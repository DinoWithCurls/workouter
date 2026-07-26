import { LoggedSet, PlanExercise } from '@/schema';
import { validPlan } from '@/schema/__fixtures__/plan';
import { setRowsFor } from '../log';
import {
  canRemoveRow,
  commitDecision,
  isExtraRow,
  isRowChecked,
  isRowDirty,
  removeDecision,
  valueAt,
} from '../set-editing';

const lateralRaise: PlanExercise = validPlan.days[0].exercises[0]; // 3 x 12-15 @ 5kg

const set = (weightKg: number, reps: number): LoggedSet => ({ weightKg, reps });

describe('valueAt — an uncommitted edit wins over what the row derived', () => {
  it('shows the row when nothing is pending', () => {
    const rows = setRowsFor(lateralRaise, []);

    expect(valueAt(rows, {}, 0)).toEqual({ weightKg: 5, reps: 15 });
  });

  it('shows the held edit for the row being edited, and only that row', () => {
    const rows = setRowsFor(lateralRaise, []);
    const pending = { 1: { weightKg: 7.5, reps: 12 } };

    expect(valueAt(rows, pending, 1)).toEqual({ weightKg: 7.5, reps: 12 });
    expect(valueAt(rows, pending, 0)).toEqual({ weightKg: 5, reps: 15 });
  });
});

describe('isExtraRow — where the plan ends and you begin', () => {
  it('is false for the rows the plan asked for', () => {
    expect(isExtraRow(lateralRaise, [], 0)).toBe(false);
    expect(isExtraRow(lateralRaise, [], 2)).toBe(false);
  });

  it('is true for a row you added past the planned count', () => {
    expect(isExtraRow(lateralRaise, [], 3)).toBe(true);
  });

  it('stops treating a row as extra once enough sets are logged to reach it', () => {
    // Four logged sets on a three-set plan: row 3 is now real history, not an
    // empty row you asked for, so it must not be droppable as "extra".
    const logged = [set(5, 15), set(5, 15), set(5, 15), set(5, 14)];

    expect(isExtraRow(lateralRaise, logged, 3)).toBe(false);
  });
});

describe('canRemoveRow — the plan is not yours to delete', () => {
  it('refuses to remove a planned row you simply have not done yet', () => {
    const rows = setRowsFor(lateralRaise, []);

    expect(canRemoveRow(lateralRaise, [], rows, 0)).toBe(false);
  });

  it('allows removing a set you actually logged', () => {
    const logged = [set(5, 15)];
    const rows = setRowsFor(lateralRaise, logged);

    expect(canRemoveRow(lateralRaise, logged, rows, 0)).toBe(true);
  });

  it('allows giving back an empty row you added', () => {
    const rows = setRowsFor(lateralRaise, [], 1);

    expect(canRemoveRow(lateralRaise, [], rows, 3)).toBe(true);
  });
});

describe('isRowDirty / isRowChecked — the tick is what saves an edit', () => {
  const logged = [set(5, 15)];

  it('is not dirty when the held value matches what the row already showed', () => {
    const rows = setRowsFor(lateralRaise, logged);
    const pending = { 0: { weightKg: 5, reps: 15 } };

    expect(isRowDirty(rows, pending, 0)).toBe(false);
    expect(isRowChecked(rows, pending, 0)).toBe(true);
  });

  it('un-checks a logged row while an unsaved change is held', () => {
    // Otherwise the tick reads as "done" and the edit is silently stranded.
    const rows = setRowsFor(lateralRaise, logged);
    const pending = { 0: { weightKg: 7.5, reps: 15 } };

    expect(isRowDirty(rows, pending, 0)).toBe(true);
    expect(isRowChecked(rows, pending, 0)).toBe(false);
  });

  it('never checks a row that was never logged', () => {
    const rows = setRowsFor(lateralRaise, []);

    expect(isRowChecked(rows, {}, 0)).toBe(false);
  });
});

describe('commitDecision — what ✓ means', () => {
  it('logs a new set for a row that has never been logged', () => {
    const rows = setRowsFor(lateralRaise, []);

    expect(commitDecision(lateralRaise, [], rows, {}, 0)).toEqual({
      mode: 'log',
      value: { weightKg: 5, reps: 15 },
      freesExtraRow: false,
    });
  });

  it('updates in place when the row is already logged', () => {
    const logged = [set(5, 15)];
    const rows = setRowsFor(lateralRaise, logged);
    const pending = { 0: { weightKg: 7.5, reps: 12 } };

    expect(commitDecision(lateralRaise, logged, rows, pending, 0)).toEqual({
      mode: 'update',
      index: 0,
      value: { weightKg: 7.5, reps: 12 },
    });
  });

  it('commits the held edit rather than the derived value', () => {
    const rows = setRowsFor(lateralRaise, []);
    const pending = { 0: { weightKg: 10, reps: 8 } };

    expect(commitDecision(lateralRaise, [], rows, pending, 0)).toMatchObject({
      mode: 'log',
      value: { weightKg: 10, reps: 8 },
    });
  });

  it('frees the extra row when you fill one in, so the count stops growing', () => {
    // Filling an extra row turns it into a real set. If it kept counting as
    // extra, the card would grow a new empty row every time you logged one.
    const rows = setRowsFor(lateralRaise, [], 1);

    expect(commitDecision(lateralRaise, [], rows, {}, 3)).toEqual({
      mode: 'log',
      value: { weightKg: 5, reps: 15 },
      freesExtraRow: true,
    });
  });
});

describe('removeDecision — what ✕ means', () => {
  it('forgets a real set', () => {
    const logged = [set(5, 15)];
    const rows = setRowsFor(lateralRaise, logged);

    expect(removeDecision(rows, 0)).toEqual({ mode: 'removeLogged', index: 0 });
  });

  it('gives back an empty row without touching the log', () => {
    const rows = setRowsFor(lateralRaise, [], 1);

    expect(removeDecision(rows, 3)).toEqual({ mode: 'dropExtraRow' });
  });
});
