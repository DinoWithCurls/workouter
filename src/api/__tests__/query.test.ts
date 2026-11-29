import { dehydrate, hydrate, MutationObserver, onlineManager, QueryClient } from '@tanstack/react-query';

import { example } from '../__fixtures__/examples';
import { ApiError, Client } from '../client';
import { DayLog, DayLogStored, JobStatus } from '../schema';
import { dayScope, jobPollInterval, jobRefetch, queryKeys, makeQueryClient as makeClient, PlanDays, SaveDayLog, sendDayLog } from '../query';

const stored = example('day-log-stored.json') as DayLogStored;

// Every client made here is cleared after its test: its cache's collection
// timers would otherwise keep Jest from exiting. `clear` drops mutations without
// stopping theirs, so each is destroyed first.
const made: QueryClient[] = [];
const makeQueryClient = (c: Client) => {
  const qc = makeClient(c);
  made.push(qc);
  return qc;
};
afterEach(() =>
  made.splice(0).forEach((qc) => {
    qc.getMutationCache().getAll().forEach((m) => m.destroy());
    qc.clear();
  }),
);
const log = (reps: number): DayLog => ({
  day: 1,
  entries: [{ slotId: 'a', patternId: 'leg_press', sets: [{ weightKg: 100, reps }], outcome: 'completed' }],
});

/** A client whose day-log PUT answers from a list and records what it was sent. */
function fakeClient(...puts: (string | ApiError)[]) {
  const sent: { log: DayLog; ifMatch?: string }[] = [];
  let server: { log: DayLog; etag: string } | null = null;
  const client = {
    putDayLog: jest.fn(async (_w: number, _d: number, l: DayLog, ifMatch?: string) => {
      sent.push({ log: l, ifMatch });
      const next = puts.shift();
      if (next instanceof ApiError) throw next;
      return { etag: next ?? '"x"', stored };
    }),
    dayLog: jest.fn(async () => server),
  } as unknown as Client;
  return { client, sent, setServer: (s: typeof server) => (server = s) };
}

describe('sending a day log', () => {
  it('sends the ETag in the cache and keeps the one it gets back', async () => {
    const { client, sent } = fakeClient('"2"');
    const qc = makeQueryClient(client);
    qc.setQueryData(queryKeys.dayLog(8, 1), { log: log(9), etag: '"1"' });
    await sendDayLog(client, qc, { week: 8, day: 1, log: log(10) });
    expect(sent[0].ifMatch).toBe('"1"');
    expect(qc.getQueryData(queryKeys.dayLog(8, 1))).toEqual({ log: log(10), etag: '"2"' });
  });

  it.each(['stale', 'if_match_required'])('on %s, merges the server copy and sends once more', async (code) => {
    const { client, sent, setServer } = fakeClient(new ApiError(code === 'stale' ? 412 : 428, code, 'changed'), '"3"');
    const other: DayLog = {
      day: 1,
      entries: [{ slotId: 'b', patternId: 'leg_curl', sets: [{ weightKg: 40, reps: 12 }], outcome: 'completed' }],
    };
    setServer({ log: other, etag: '"2"' });
    await sendDayLog(client, makeQueryClient(client), { week: 8, day: 1, log: log(10) });
    expect(sent).toHaveLength(2);
    expect(sent[1].ifMatch).toBe('"2"');
    expect(sent[1].log.entries.map((e) => e.slotId)).toEqual(['a', 'b']);
  });

  it('does not retry a refusal', async () => {
    const { client, sent } = fakeClient(new ApiError(400, 'invalid', 'bad'));
    await expect(sendDayLog(client, makeQueryClient(client), { week: 8, day: 1, log: log(10) })).rejects.toMatchObject({
      code: 'invalid',
    });
    expect(sent).toHaveLength(1);
  });
});

describe('day log mutations', () => {
  afterEach(() => onlineManager.setOnline(true));

  const save = (qc: QueryClient, reps: number) =>
    new MutationObserver<unknown, Error, SaveDayLog>(qc, { mutationKey: ['dayLog'], scope: { id: dayScope(8, 1) } }).mutate({
      week: 8,
      day: 1,
      log: log(reps),
    });

  it('wait while offline and go when the network is back', async () => {
    const { client, sent } = fakeClient('"1"');
    const qc = makeQueryClient(client);
    // Mounted, as the provider does: that is what resumes paused mutations.
    qc.mount();
    onlineManager.setOnline(false);
    const pending = save(qc, 10);
    await Promise.resolve();
    expect(sent).toHaveLength(0);
    expect(qc.getMutationCache().getAll()[0].state.isPaused).toBe(true);
    onlineManager.setOnline(true);
    await pending;
    expect(sent).toHaveLength(1);
    qc.unmount();
  });

  it('made offline, survive the app being closed and go on the next launch', async () => {
    const before = fakeClient();
    const closed = makeQueryClient(before.client);
    onlineManager.setOnline(false);
    void save(closed, 10).catch(() => undefined);
    await Promise.resolve();
    // What the persister writes to disk, read back by the next launch's client.
    const onDisk = JSON.parse(JSON.stringify(dehydrate(closed)));
    expect(onDisk.mutations).toHaveLength(1);

    const after = fakeClient('"1"');
    const next = makeQueryClient(after.client);
    hydrate(next, onDisk);
    onlineManager.setOnline(true);
    await next.resumePausedMutations();
    expect(before.sent).toHaveLength(0);
    expect(after.sent.map((s) => s.log)).toEqual([log(10)]);
  });

  it('for one day run in order, each with the ETag the last one got', async () => {
    const { client, sent } = fakeClient('"1"', '"2"');
    const qc = makeQueryClient(client);
    await Promise.all([save(qc, 9), save(qc, 10)]);
    expect(sent.map((s) => s.log.entries[0].sets[0].reps)).toEqual([9, 10]);
    expect(sent[1].ifMatch).toBe('"1"');
  });
});

describe('polling a planning job', () => {
  const status = (s: string) => ({ job: { status: s } }) as JobStatus;
  it('is every 2 s for 20 s, then 5 s, and stops when the job ends', () => {
    expect(jobPollInterval(undefined, 0, 1_000)).toBe(2_000);
    expect(jobPollInterval(status('running'), 0, 25_000)).toBe(5_000);
    expect(jobPollInterval(status('done'), 0, 25_000)).toBe(false);
    expect(jobPollInterval(status('failed'), 0, 1_000)).toBe(false);
  });

  it('stops for good once the server no longer has the job, and not for other failures', () => {
    expect(jobRefetch({ error: new ApiError(404, 'not_found', 'no such job') }, 0, 1_000)).toBe(false);
    expect(jobRefetch({ error: new ApiError(0, 'offline', 'no network') }, 0, 1_000)).toBe(2_000);
    expect(jobRefetch({ data: status('running'), error: null }, 0, 25_000)).toBe(5_000);
  });
});

describe('asking for a planning job', () => {
  const ask = (qc: QueryClient) =>
    new MutationObserver<unknown, Error, PlanDays>(qc, { mutationKey: ['planDays'] }).mutate({ week: 8, days: [1], idempotencyKey: 'k' });

  it('is not repeated after a refusal that has its own words', async () => {
    const planDays = jest.fn().mockRejectedValue(new ApiError(429, 'rate_limited', 'Too often.', 60));
    const qc = makeQueryClient({ planDays } as unknown as Client);
    await expect(ask(qc)).rejects.toMatchObject({ code: 'rate_limited' });
    expect(planDays).toHaveBeenCalledTimes(1);
  });

  it('is repeated, with the same key, when the server fails', async () => {
    const planDays = jest.fn().mockRejectedValueOnce(new ApiError(503, 'unavailable', 'down')).mockResolvedValue({ id: 'j1' });
    const qc = makeQueryClient({ planDays } as unknown as Client);
    await expect(ask(qc)).resolves.toEqual({ id: 'j1' });
    expect(planDays.mock.calls).toEqual([
      [8, [1], 'k'],
      [8, [1], 'k'],
    ]);
  });
});
