import { DayLog, LogEntry } from '@/api/schema';
import { mergeDay } from '../merge';

const entry = (slotId: string | null, patternId: string, reps: number[]): LogEntry => ({
  slotId,
  patternId,
  sets: reps.map((r) => ({ weightKg: 20, reps: r })),
  outcome: 'completed',
});

describe('merging a day the server changed', () => {
  const local: DayLog = {
    day: 1,
    notes: 'from the phone',
    entries: [entry('a', 'leg_press', [10, 10]), entry(null, 'cable_crunch', [15])],
  };

  it('keeps the phone version of every slot it logged', () => {
    const server: DayLog = { day: 1, entries: [entry('a', 'leg_press', [8])] };
    expect(mergeDay(local, server).entries).toEqual(local.entries);
  });

  it('keeps what only the server has: other slots and other off-plan work', () => {
    const server: DayLog = {
      day: 1,
      notes: 'from elsewhere',
      bodyweightKg: 91,
      entries: [entry('b', 'leg_curl', [12]), entry(null, 'cable_crunch', [15]), entry(null, 'elliptical', [20])],
    };
    const merged = mergeDay(local, server);
    expect(merged.entries.map((e) => e.slotId ?? e.patternId)).toEqual(['a', 'cable_crunch', 'b', 'elliptical']);
    expect(merged.notes).toBe('from the phone');
    expect(merged.bodyweightKg).toBe(91);
  });

  it('is the phone version when the server has none', () => {
    expect(mergeDay(local, null)).toBe(local);
  });
});
