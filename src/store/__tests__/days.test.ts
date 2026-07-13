import { dayNumberForDate, initialDayNumber, isRestDay, weekdayLabelForDay } from '../days';

/** Local dates, since the mapping is driven by getDay() in the device's timezone. */
const on = (iso: string) => new Date(`${iso}T09:00:00`);

describe('weekday -> day number', () => {
  it('maps the five training days', () => {
    expect(dayNumberForDate(on('2026-07-13'))).toBe(1); // Monday
    expect(dayNumberForDate(on('2026-07-14'))).toBe(2); // Tuesday
    expect(dayNumberForDate(on('2026-07-15'))).toBe(3); // Wednesday
    expect(dayNumberForDate(on('2026-07-17'))).toBe(4); // Friday
    expect(dayNumberForDate(on('2026-07-18'))).toBe(5); // Saturday
  });

  it('treats Thursday and Sunday as rest', () => {
    expect(dayNumberForDate(on('2026-07-16'))).toBeNull(); // Thursday
    expect(dayNumberForDate(on('2026-07-19'))).toBeNull(); // Sunday

    expect(isRestDay(on('2026-07-16'))).toBe(true);
    expect(isRestDay(on('2026-07-13'))).toBe(false);
  });
});

describe('initialDayNumber', () => {
  it('opens to today on a training day', () => {
    expect(initialDayNumber(on('2026-07-15'))).toBe(3);
  });

  it('opens Wednesday to Day 3 even when Tuesday was skipped', () => {
    // Skipping a session doesn't slide the week: Wednesday is Day 3, and Day 2
    // simply stays unlogged.
    expect(initialDayNumber(on('2026-07-15'))).toBe(3);
  });

  it('falls back to the last training day on a rest day', () => {
    expect(initialDayNumber(on('2026-07-16'))).toBe(3); // Thursday -> Wednesday's Day 3
    expect(initialDayNumber(on('2026-07-19'))).toBe(5); // Sunday -> Saturday's Day 5
  });
});

describe('weekdayLabelForDay', () => {
  it('names the weekday each day falls on', () => {
    expect(weekdayLabelForDay(1)).toBe('Mon');
    expect(weekdayLabelForDay(4)).toBe('Fri');
    expect(weekdayLabelForDay(5)).toBe('Sat');
  });
});
