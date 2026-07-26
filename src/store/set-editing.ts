import { LoggedSet, PlanExercise } from '@/schema';
import { baseRowCount, SetRow } from '@/store/log';

/**
 * The rules for editing set rows, as decisions rather than effects.
 *
 * `setRowsFor` decides what the rows *say*; this decides what your taps *mean*.
 * The two are separate because rows are derived from stored data, while an edit
 * in progress is not stored at all: a stepper you have nudged but not yet
 * confirmed is a pending value, and a row you asked for with "+ Add set" is not
 * a set until you tap ✓. Both live only for as long as the card is open.
 *
 * Kept pure and free of React so the awkward cases — which are all about *when*
 * a row stops being extra, and which pending edits survive — can be tested
 * directly instead of through a rendered card.
 */

export type SetValue = { weightKg: number; reps: number };

/** Edits held against a row index, before ✓ commits them. */
export type PendingEdits = Record<number, SetValue>;

/** What a row currently shows: your uncommitted edit if there is one, else the row. */
export function valueAt(rows: SetRow[], pending: PendingEdits, index: number): SetValue {
  return pending[index] ?? { weightKg: rows[index].weightKg, reps: rows[index].reps };
}

/** True for a row that exists only because you tapped "+ Add set". */
export function isExtraRow(exercise: PlanExercise, logged: LoggedSet[], index: number): boolean {
  return index >= baseRowCount(exercise, logged);
}

/**
 * Nothing to remove on a planned row you simply haven't done yet — removing it
 * would delete part of the plan, which the log has no business doing.
 */
export function canRemoveRow(
  exercise: PlanExercise,
  logged: LoggedSet[],
  rows: SetRow[],
  index: number,
): boolean {
  return rows[index].logged || isExtraRow(exercise, logged, index);
}

/** True when a held edit differs from what the row was showing. */
export function isRowDirty(rows: SetRow[], pending: PendingEdits, index: number): boolean {
  const edit = pending[index];
  if (edit == null) return false;
  return edit.weightKg !== rows[index].weightKg || edit.reps !== rows[index].reps;
}

/**
 * Whether ✓ should read as already-done. A logged row with an unsaved edit is
 * deliberately *not* checked: the tick is what saves the change, so showing it
 * as done would leave the edit stranded.
 */
export function isRowChecked(rows: SetRow[], pending: PendingEdits, index: number): boolean {
  return rows[index].logged && !isRowDirty(rows, pending, index);
}

/**
 * What tapping ✓ means.
 *
 * `freesExtraRow` is the non-obvious half: logging an extra row turns it into a
 * real set, so it must stop counting as extra. Without that the row count grows
 * by one every time you fill one in.
 */
export type CommitDecision =
  | { mode: 'update'; index: number; value: SetValue }
  | { mode: 'log'; value: SetValue; freesExtraRow: boolean };

export function commitDecision(
  exercise: PlanExercise,
  logged: LoggedSet[],
  rows: SetRow[],
  pending: PendingEdits,
  index: number,
): CommitDecision {
  const value = valueAt(rows, pending, index);

  if (rows[index].logged) return { mode: 'update', index, value };
  return { mode: 'log', value, freesExtraRow: isExtraRow(exercise, logged, index) };
}

/** What tapping ✕ means: forget a real set, or give back a row you never filled. */
export type RemoveDecision = { mode: 'removeLogged'; index: number } | { mode: 'dropExtraRow' };

export function removeDecision(rows: SetRow[], index: number): RemoveDecision {
  return rows[index].logged ? { mode: 'removeLogged', index } : { mode: 'dropExtraRow' };
}
