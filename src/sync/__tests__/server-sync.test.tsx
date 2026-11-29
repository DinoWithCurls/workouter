import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, waitFor } from '@testing-library/react-native';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { ApiError, Client } from '@/api/client';
import { ClientProvider, makeQueryClient } from '@/api/query';
import { DayLog, DayPlan } from '@/api/schema';
import { exerciseKey } from '@/store/log';
import { StoreActions, StoreProvider, StoreState, useStore, useStoreActions } from '@/store/store';
import { advance } from '@/test/render';
import { retrySends, sendFailure, ServerSync, useSendFailure, useSendLock } from '../server-sync';

/**
 * A fresh install against a server that has a planned, partly logged week: the
 * real store and the real sync, with only the network faked.
 */

const plan: DayPlan = {
  day: 2,
  label: 'Pull',
  source: 'generated',
  exercises: [
    { slotId: 's1', patternId: 'lat_pulldown', targetSets: 3, targetReps: '10-12', targetWeightKg: 30, restSeconds: 90 },
    { slotId: 's2', patternId: 'seated_cable_row', targetSets: 3, targetReps: '10-12', targetWeightKg: 25, restSeconds: 90 },
  ],
};

const stored: DayLog = {
  day: 2,
  loggedAt: '2026-10-01',
  entries: [
    { slotId: 's2', patternId: 'seated_cable_row', sets: [{ weightKg: 25, reps: 12 }], outcome: 'incomplete', performedOrder: 1 },
    { slotId: null, patternId: 'cable_crunch', sets: [{ weightKg: 20, reps: 15 }], outcome: 'completed' },
  ],
};

function fakeServer(
  put: () => Promise<unknown> = async () => ({
    etag: '"2"',
    stored: { stored: true, week: 6, day: 2, changed: true },
  }),
  log: { log: DayLog; etag: string } | null = { log: stored, etag: '"1"' },
) {
  const putDayLog = jest.fn(put);
  const client = {
    weeks: async () => ({ weeks: [{ week: 5, planDays: 6 }, { week: 6, plan: 'generated', planDays: 1 }, { week: 7, planDays: 0 }] }),
    week: async () => ({
      week: 6,
      phase: 'build',
      days: [
        { day: 1, type: 'push', label: 'Push', plan: 'none', log: 'none', offPlanAllowed: true },
        { day: 2, type: 'pull', label: 'Pull', plan: 'ready', log: 'partial', offPlanAllowed: true },
      ],
    }),
    dayPlan: async () => plan,
    dayLog: async () => log,
    putDayLog,
  } as unknown as Client;
  return { client, putDayLog };
}

type Sink = { state: StoreState; actions: StoreActions };

// Each test's client is torn down after it: the cache's collection timers would
// otherwise keep Jest from exiting.
const mounted: { qc: QueryClient; unmount: () => unknown }[] = [];
afterEach(async () => {
  for (const { qc, unmount } of mounted.splice(0)) {
    await unmount();
    qc.getMutationCache().getAll().forEach((m) => m.destroy());
    qc.clear();
  }
  jest.useRealTimers();
});

async function mount(client: Client) {
  const sink = {} as Sink;
  function Probe() {
    const state = useStore();
    const actions = useStoreActions();
    useEffect(() => {
      sink.state = state;
      sink.actions = actions;
    });
    return null;
  }
  const qc: QueryClient = makeQueryClient(client);
  // `render` is async as of RNTL 14.
  const view = await render(
    <QueryClientProvider client={qc}>
      <ClientProvider value={client}>
        <StoreProvider>
          <Probe />
          <ServerSync />
        </StoreProvider>
      </ClientProvider>
    </QueryClientProvider>,
  );
  mounted.push({ qc, unmount: view.unmount });
  return { sink };
}

beforeEach(() => AsyncStorage.clear());

describe('ServerSync on a fresh install', () => {
  it('brings in the newest planned week and its log, and sends nothing back', async () => {
    jest.useFakeTimers();
    const { client, putDayLog } = fakeServer();
    const { sink } = await mount(client);

    await waitFor(() => expect(sink.state.draft?.exercises[exerciseKey(2, 1)]).toBeDefined());
    expect(sink.state.plan?.week).toBe(6);
    expect(sink.state.plan?.days.map((d) => d.dayNumber)).toEqual([2]);
    expect(sink.state.draft?.exercises[exerciseKey(2, 1)].sets).toEqual([{ weightKg: 25, reps: 12 }]);

    await advance(60_000);
    expect(putDayLog).not.toHaveBeenCalled();
  });

  it('sends a day once it is logged here, keeping what only the server had', async () => {
    jest.useFakeTimers();
    const { client, putDayLog } = fakeServer();
    const { sink } = await mount(client);
    await waitFor(() => expect(sink.state.draft?.exercises[exerciseKey(2, 1)]).toBeDefined());

    await act(async () => sink.actions.logSet(2, 0, { weightKg: 30, reps: 12 }));
    await waitFor(() => expect(putDayLog).toHaveBeenCalledTimes(1), { timeout: 3000 });

    const [week, day, sent, ifMatch] = putDayLog.mock.calls[0] as unknown as [number, number, DayLog, string];
    expect([week, day, ifMatch]).toEqual([6, 2, '"1"']);
    expect(sent.entries.map((e) => [e.slotId, e.sets.length])).toEqual([
      ['s1', 1],
      ['s2', 1],
      [null, 1],
    ]);
  });
});

describe('ServerSync with a day the server never got', () => {
  /** Week 6 is open on this phone, with a completed day 2 whose set was never confirmed. */
  async function leftUnsent() {
    await AsyncStorage.multiSet([
      ['workouter:currentWeek', '6'],
      [
        'workouter:draft:6',
        JSON.stringify({
          week: 6,
          generalNotes: '',
          exercises: { [exerciseKey(2, 0)]: { sets: [{ weightKg: 30, reps: 10 }], completed: false, notes: '' } },
        }),
      ],
      ['workouter:unsent', JSON.stringify({ '6:2': 1 })],
      ['workouter:completed', JSON.stringify(['6:2'])],
    ]);
  }

  it('sends it on the next launch, and then counts it sent', async () => {
    jest.useFakeTimers();
    await leftUnsent();
    const { client, putDayLog } = fakeServer();
    const { sink } = await mount(client);

    await waitFor(() => expect(putDayLog).toHaveBeenCalledTimes(1), { timeout: 3000 });
    const sent = (putDayLog.mock.calls[0] as unknown as [number, number, DayLog])[2];
    expect(sent.entries[0]).toMatchObject({ slotId: 's1', sets: [{ weightKg: 30, reps: 10 }] });
    await waitFor(() => expect(sink.state.unsent).toEqual({}));
  });

  it('keeps it unsent when the send fails', async () => {
    jest.useFakeTimers();
    await leftUnsent();
    const { client, putDayLog } = fakeServer(async () => {
      throw new ApiError(400, 'bad_request', 'no');
    });
    const { sink } = await mount(client);

    await waitFor(() => expect(putDayLog).toHaveBeenCalledTimes(1), { timeout: 3000 });
    await advance(1_000);
    expect(sink.state.unsent).toEqual({ '6:2': 1 });
  });
});

describe('sendFailure', () => {
  const ok = { status: 'success' as const, error: null, paused: false };
  const refused = { status: 'error' as const, error: new ApiError(400, 'bad_request', 'no'), paused: false };
  const offline = { status: 'error' as const, error: new ApiError(0, 'offline', 'Network request failed'), paused: false };
  const sending = { status: 'pending' as const, error: null, paused: false };
  const waiting = { status: 'pending' as const, error: null, paused: true };

  it('says why the latest send gave up while the day is unsent', () => {
    expect(sendFailure(true, [refused])).toBe('failed');
    expect(sendFailure(true, [offline])).toBe('offline');
    expect(sendFailure(true, [ok, offline])).toBe('offline');
  });

  it('is refused when the server did not know the phone, and the next send is the one that counts', () => {
    const unknown = { status: 'error' as const, error: new ApiError(401, 'unauthorized', 'no'), paused: false };
    expect(sendFailure(true, [unknown])).toBe('refused');
    expect(sendFailure(true, [unknown, sending])).toBe('refused');
    expect(sendFailure(true, [unknown, ok])).toBeNull();
    expect(sendFailure(false, [unknown])).toBeNull();
  });

  it('is failed for anything that is not a missing answer', () => {
    expect(sendFailure(true, [{ status: 'error', error: new TypeError('x'), paused: false }])).toBe('failed');
    expect(sendFailure(true, [{ status: 'error', error: new ApiError(503, 'unavailable', 'down'), paused: false }])).toBe('failed');
  });

  it('keeps saying why while the next try is in flight', () => {
    expect(sendFailure(true, [offline, sending])).toBe('offline');
  });

  it('is offline while a send waits for signal', () => {
    expect(sendFailure(true, [waiting])).toBe('offline');
    expect(sendFailure(true, [refused, waiting])).toBe('offline');
  });

  it('is null once sent, before any send has ended, and when the latest worked', () => {
    expect(sendFailure(false, [refused])).toBeNull();
    expect(sendFailure(true, [])).toBeNull();
    expect(sendFailure(true, [sending])).toBeNull();
    expect(sendFailure(true, [refused, ok])).toBeNull();
  });
});

describe('useSendFailure', () => {
  it("reads only its own day's sends", async () => {
    jest.useFakeTimers();
    // Days 1 and 2 both unsent: day 1's send never comes back, day 2's is refused.
    const day = (n: number): DayPlan => ({ ...plan, day: n, label: n === 1 ? 'Push' : 'Pull' });
    const putDayLog = jest.fn((_w: number, d: number) =>
      d === 1 ? new Promise(() => {}) : Promise.reject(new ApiError(400, 'bad_request', 'no')),
    );
    const client = {
      weeks: async () => ({ weeks: [{ week: 6, plan: 'generated', planDays: 2 }] }),
      week: async () => ({
        week: 6,
        phase: 'build',
        days: [1, 2].map((n) => ({ day: n, type: n === 1 ? 'push' : 'pull', label: 'x', plan: 'ready', log: 'none', offPlanAllowed: true })),
      }),
      dayPlan: async (_w: number, d: number) => day(d),
      dayLog: async () => null,
      putDayLog,
    } as unknown as Client;
    await AsyncStorage.multiSet([
      ['workouter:currentWeek', '6'],
      [
        'workouter:draft:6',
        JSON.stringify({
          week: 6,
          generalNotes: '',
          exercises: {
            [exerciseKey(1, 0)]: { sets: [{ weightKg: 30, reps: 10 }], notes: '' },
            [exerciseKey(2, 0)]: { sets: [{ weightKg: 30, reps: 10 }], notes: '' },
          },
        }),
      ],
      ['workouter:unsent', JSON.stringify({ '6:1': 1, '6:2': 1 })],
      ['workouter:completed', JSON.stringify(['6:1', '6:2'])],
    ]);

    const seen: Record<number, string | null> = {};
    function Probe({ n }: { n: number }) {
      seen[n] = useSendFailure(6, n);
      return null;
    }
    const qc = makeQueryClient(client);
    const view = await render(
      <QueryClientProvider client={qc}>
        <ClientProvider value={client}>
          <StoreProvider>
            <Probe n={1} />
            <Probe n={2} />
            <ServerSync />
          </StoreProvider>
        </ClientProvider>
      </QueryClientProvider>,
    );
    mounted.push({ qc, unmount: view.unmount });

    await waitFor(() => expect(seen[2]).toBe('failed'), { timeout: 4000 });
    expect(putDayLog.mock.calls.map((c) => c[1]).sort()).toEqual([1, 2]);
    expect(seen[1]).toBeNull();
  });
});

describe('a day in progress and a day completed', () => {
  const sent = { etag: '"1"', stored: { stored: true, week: 6, day: 2, changed: true } };
  const body = (put: jest.Mock, n: number) => put.mock.calls[n][2] as DayLog;

  beforeEach(() => {
    jest.useFakeTimers();
    (AppState.addEventListener as jest.Mock).mockClear();
  });

  const background = () =>
    act(async () => {
      for (const [type, listener] of (AppState.addEventListener as jest.Mock).mock.calls) {
        if (type === 'change') listener('background');
      }
    });

  /** A phone with the week in, and one set on day 2 that the server has no log for. */
  async function inProgress(put = jest.fn(async () => sent)) {
    const { client } = fakeServer(put as () => Promise<unknown>, null);
    const { sink } = await mount(client);
    await waitFor(() => expect(sink.state.plan?.week).toBe(6));
    await act(async () => sink.actions.logSet(2, 0, { weightKg: 30, reps: 12 }));
    return { sink, put };
  }

  it('is never sent while in progress: not after the pause, not on the retry, not on leaving the app', async () => {
    const { sink, put } = await inProgress();

    await advance(2_000);
    await advance(60_000);
    await background();
    await advance(1_000);

    expect(put).not.toHaveBeenCalled();
    expect(sink.state.unsent).toEqual({ '6:2': 1 });
  });

  it('is sent by Send now, and only that sends it', async () => {
    const { sink, put } = await inProgress();

    await act(async () => retrySends());
    await advance(100);
    expect(put).not.toHaveBeenCalled();

    await act(async () => retrySends(true));
    await advance(100);
    expect(put).toHaveBeenCalledTimes(1);
    expect(sink.state.unsent).toEqual({});
  });

  it('is sent at once on Complete, with what was not done skipped or couldn\'t finish', async () => {
    const { sink, put } = await inProgress();

    await act(async () => sink.actions.completeDay(2));
    await advance(100);

    expect(put).toHaveBeenCalledTimes(1);
    expect(body(put, 0).entries.map((e) => [e.slotId, e.outcome, e.sets.length])).toEqual([
      ['s1', 'incomplete', 1],
      ['s2', 'skipped', 0],
    ]);
    expect(sink.state.unsent).toEqual({});
  });

  it('sends an edit after Complete after the pause, and a later one on leaving the app', async () => {
    const { sink, put } = await inProgress();
    await act(async () => sink.actions.completeDay(2));
    await advance(100);
    expect(put).toHaveBeenCalledTimes(1);

    await act(async () => sink.actions.updateExercise(2, 0, { difficulty: 'hard' }));
    await advance(1_000);
    expect(put).toHaveBeenCalledTimes(1);
    await advance(600);
    expect(put).toHaveBeenCalledTimes(2);
    expect(body(put, 1).entries[0]).toMatchObject({ slotId: 's1', difficulty: 'hard' });

    await act(async () => sink.actions.updateExercise(2, 1, { difficulty: 'easy' }));
    await background();
    await advance(100);
    expect(put).toHaveBeenCalledTimes(3);
    expect(body(put, 2).entries[1]).toMatchObject({ slotId: 's2', difficulty: 'easy' });
  });

  it('tries a completed day again after a failed send, and leaves it unsent meanwhile', async () => {
    const put = jest
      .fn()
      .mockRejectedValueOnce(new ApiError(400, 'bad_request', 'no'))
      .mockResolvedValue(sent);
    const { sink } = await inProgress(put);

    await act(async () => sink.actions.completeDay(2));
    await advance(100);
    expect(put).toHaveBeenCalledTimes(1);
    expect(sink.state.unsent).toEqual({ '6:2': 2 });

    await advance(29_000);
    expect(put).toHaveBeenCalledTimes(1);
    await advance(3_000);
    expect(put).toHaveBeenCalledTimes(2);
    expect(sink.state.unsent).toEqual({});
  });

  it('stays in progress after Send now: a later set is not sent, after the pause or on leaving the app', async () => {
    const { sink, put } = await inProgress();

    await act(async () => retrySends(true));
    await advance(100);
    expect(put).toHaveBeenCalledTimes(1);
    expect(sink.state.completed).toEqual([]);

    await act(async () => sink.actions.logSet(2, 0, { weightKg: 30, reps: 10 }));
    await advance(2_000);
    await background();
    await advance(1_000);

    expect(put).toHaveBeenCalledTimes(1);
    expect(sink.state.unsent).toEqual({ '6:2': 1 });
  });

  it('counts a day as completed when the server\'s log is read into a phone with nothing of it, and sends its edits', async () => {
    const put = jest.fn(async () => sent);
    const { client } = fakeServer(put as () => Promise<unknown>);
    const { sink } = await mount(client);
    await waitFor(() => expect(sink.state.draft?.exercises[exerciseKey(2, 1)]).toBeDefined());

    expect(sink.state.completed).toEqual(['6:2']);
    expect(sink.state.unsent).toEqual({});

    await act(async () => sink.actions.updateExercise(2, 1, { difficulty: 'easy' }));
    await advance(1_000);
    expect(put).not.toHaveBeenCalled();
    await advance(600);
    expect(put).toHaveBeenCalledTimes(1);
  });

  it('does not count a day as completed when the server\'s log is read into a phone with sets of it', async () => {
    await AsyncStorage.multiSet([
      ['workouter:currentWeek', '6'],
      [
        'workouter:draft:6',
        JSON.stringify({ week: 6, generalNotes: '', exercises: { [exerciseKey(2, 0)]: { sets: [{ weightKg: 30, reps: 10 }], notes: '' } } }),
      ],
    ]);
    const put = jest.fn(async () => sent);
    const { client } = fakeServer(put as () => Promise<unknown>);
    const { sink } = await mount(client);
    await waitFor(() => expect(sink.state.draft?.exercises[exerciseKey(2, 1)]).toBeDefined());

    expect(sink.state.completed).toEqual([]);
    await act(async () => sink.actions.updateExercise(2, 0, { difficulty: 'easy' }));
    await advance(5_000);
    expect(put).not.toHaveBeenCalled();
  });

  /** Week 6 open on this phone, day 2 with a set that was never confirmed. */
  async function restart(completed: string[]) {
    await AsyncStorage.multiSet([
      ['workouter:currentWeek', '6'],
      [
        'workouter:draft:6',
        JSON.stringify({ week: 6, generalNotes: '', exercises: { [exerciseKey(2, 0)]: { sets: [{ weightKg: 30, reps: 10 }], notes: '' } } }),
      ],
      ['workouter:unsent', JSON.stringify({ '6:2': 1 })],
      ['workouter:completed', JSON.stringify(completed)],
    ]);
    const put = jest.fn(async () => sent);
    const { client } = fakeServer(put as () => Promise<unknown>, null);
    await mount(client);
    await advance(5_000);
    return put;
  }

  it('sends a completed day left unsent when the app restarts', async () => {
    expect(await restart(['6:2'])).toHaveBeenCalledTimes(1);
  });

  it('leaves a day in progress unsent when the app restarts', async () => {
    const put = await restart([]);
    await advance(60_000);
    expect(put).not.toHaveBeenCalled();
  });
});

describe('useSendLock', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('ends 20 seconds after Complete even when no send ever starts, and not before, while the day still reads as sending', async () => {
    await AsyncStorage.multiSet([
      ['workouter:currentWeek', '6'],
      ['workouter:draft:6', JSON.stringify({ week: 6, generalNotes: '', exercises: {} })],
    ]);
    const { client } = fakeServer();
    const qc = makeQueryClient(client);
    let locked = false;
    let sending = false;
    let press = () => {};
    function Probe() {
      const lock = useSendLock(6, 2);
      const { completeDay } = useStoreActions();
      locked = lock.locked;
      sending = lock.sending;
      press = () => {
        lock.start();
        completeDay(2);
      };
      return null;
    }
    // No `ServerSync`: nothing ever sends the day.
    const view = await render(
      <QueryClientProvider client={qc}>
        <ClientProvider value={client}>
          <StoreProvider>
            <Probe />
          </StoreProvider>
        </ClientProvider>
      </QueryClientProvider>,
    );
    mounted.push({ qc, unmount: view.unmount });
    await act(async () => jest.advanceTimersByTimeAsync(100));

    await act(async () => press());
    expect(locked).toBe(true);
    await act(async () => jest.advanceTimersByTimeAsync(19_000));
    expect(locked).toBe(true);
    await act(async () => jest.advanceTimersByTimeAsync(1_100));
    expect(locked).toBe(false);
    expect(sending).toBe(true);
  });
});
