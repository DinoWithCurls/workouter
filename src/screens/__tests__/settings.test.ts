import { syncLine } from '../settings';

describe('syncLine', () => {
  const none = { completed: [], inProgress: [] };

  it('says everything is sent when nothing is waiting', () => {
    expect(syncLine(none, 6, 6)).toBe('Everything is sent.');
  });

  it('names the completed days waiting to send', () => {
    expect(syncLine({ ...none, completed: [2] }, 6, 6)).toBe('Day 2 is waiting to send.');
    expect(syncLine({ ...none, completed: [1, 2, 4] }, 6, 6)).toBe('Days 1, 2 and 4 are waiting to send.');
  });

  it('names the days in progress, which wait for Complete', () => {
    expect(syncLine({ ...none, inProgress: [3] }, 6, 6)).toBe("Day 3 is in progress on this phone; it's sent when you complete it.");
    expect(syncLine({ ...none, inProgress: [3, 4] }, 6, 6)).toBe("Days 3 and 4 are in progress on this phone; they're sent when you complete them.");
  });

  it('says both when both are waiting', () => {
    expect(syncLine({ completed: [2], inProgress: [3] }, 6, 6)).toBe(
      "Day 2 is waiting to send. Day 3 is in progress on this phone; it's sent when you complete it.",
    );
  });

  it('says a pasted week stays on the phone', () => {
    expect(syncLine({ completed: [1], inProgress: [] }, 6, 3)).toBe('Week 3 was pasted, so its log stays on this phone. Export it below.');
  });
});
