import { syncLine } from '../settings';

describe('syncLine', () => {
  const none = { completed: [], inProgress: [] };

  it('says everything is sent when nothing is waiting', () => {
    expect(syncLine(none, false)).toBe('Everything is sent.');
  });

  it('names the completed days waiting to send', () => {
    expect(syncLine({ ...none, completed: [2] }, false)).toBe('Day 2 is waiting to send.');
    expect(syncLine({ ...none, completed: [1, 2, 4] }, false)).toBe('Days 1, 2 and 4 are waiting to send.');
  });

  it('names the days in progress, which wait for Complete', () => {
    expect(syncLine({ ...none, inProgress: [3] }, false)).toBe("Day 3 is in progress on this phone; it's sent when you complete it.");
    expect(syncLine({ ...none, inProgress: [3, 4] }, false)).toBe("Days 3 and 4 are in progress on this phone; they're sent when you complete them.");
  });

  it('says both when both are waiting', () => {
    expect(syncLine({ completed: [2], inProgress: [3] }, false)).toBe(
      "Day 2 is waiting to send. Day 3 is in progress on this phone; it's sent when you complete it.",
    );
  });

  it('says when the server does not know the phone, and still names what waits', () => {
    expect(syncLine(none, true, true)).toBe("This app is set up for another phone, but everything is sent.");
    expect(syncLine({ completed: [2], inProgress: [] }, true, true)).toBe("This app is set up for another phone. Day 2 is waiting to send.");
    expect(syncLine({ completed: [2], inProgress: [] }, false, true)).toBe('Day 2 is waiting to send.');
  });

  it("says when the server can't be reached, and still names what waits", () => {
    expect(syncLine(none, true)).toBe("Can't reach the server, but everything is sent.");
    expect(syncLine({ completed: [2], inProgress: [3] }, true)).toBe(
      "Can't reach the server. Day 2 is waiting to send. Day 3 is in progress on this phone; it's sent when you complete it.",
    );
  });
});
