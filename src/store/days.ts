/**
 * The training week is Mon/Tue/Wed/Fri/Sat, with Thursday and Sunday as rest.
 * The app reads the real weekday rather than keeping a counter you have to
 * advance: on a rest day or after a skipped session, the day you land on is
 * simply the day it actually is, and a skipped day stays unlogged — which is
 * what the plan-generator skill expects to see.
 */

export const DAY_COUNT = 5;

/** JS getDay(): 0=Sun … 6=Sat. `null` means a rest day. */
const WEEKDAY_TO_DAY_NUMBER: Record<number, number | null> = {
  0: null, // Sunday  — rest
  1: 1, // Monday  — Shoulders & Traps
  2: 2, // Tuesday — Back & Biceps
  3: 3, // Wednesday — Legs & Core
  4: null, // Thursday — rest
  5: 4, // Friday  — Chest & Triceps
  6: 5, // Saturday — Full Body + Conditioning
};

export function dayNumberForDate(date: Date = new Date()): number | null {
  return WEEKDAY_TO_DAY_NUMBER[date.getDay()] ?? null;
}

export function isRestDay(date: Date = new Date()): boolean {
  return dayNumberForDate(date) === null;
}

/**
 * Which day the This Week tab should open to. On a training day that's today's
 * day. On a rest day there is no "today", so fall back to the most recent
 * training day that has passed — that's the one you'd want to review or backfill.
 */
export function initialDayNumber(date: Date = new Date()): number {
  const today = dayNumberForDate(date);
  if (today !== null) return today;

  for (let back = 1; back <= 7; back++) {
    const prev = new Date(date);
    prev.setDate(prev.getDate() - back);
    const n = dayNumberForDate(prev);
    if (n !== null) return n;
  }
  return 1;
}

export function weekdayLabelForDay(dayNumber: number): string {
  const entry = Object.entries(WEEKDAY_TO_DAY_NUMBER).find(([, n]) => n === dayNumber);
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return entry ? names[Number(entry[0])] : '';
}
