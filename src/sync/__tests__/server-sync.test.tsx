import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, waitFor } from '@testing-library/react-native';
import React, { useEffect } from 'react';

import { ApiError, Client } from '@/api/client';
import { ClientProvider, makeQueryClient } from '@/api/query';
import { DayLog, DayPlan } from '@/api/schema';
import { exerciseKey } from '@/store/log';
import { StoreActions, StoreProvider, StoreState, useStore, useStoreActions } from '@/store/store';
import { sendFailure, ServerSync, useSendFailure } from '../server-sync';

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

function fakeServer(put: () => Promise<unknown> = async () => ({
  etag: '"2"',
  stored: { stored: true, week: 6, day: 2, changed: true },
})) {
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
    dayLog: async () => ({ log: stored, etag: '"1"' }),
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
    const { client, putDayLog } = fakeServer();
    const { sink } = await mount(client);

    await waitFor(() => expect(sink.state.draft?.exercises[exerciseKey(2, 1)]).toBeDefined());
    expect(sink.state.plan?.week).toBe(6);
    expect(sink.state.plan?.days.map((d) => d.dayNumber)).toEqual([2]);
    expect(sink.state.draft?.exercises[exerciseKey(2, 1)].sets).toEqual([{ weightKg: 25, reps: 12 }]);

    await new Promise((r) => setTimeout(r, 1800));
    expect(putDayLog).not.toHaveBeenCalled();
  });

  it('sends a day once it is logged here, keeping what only the server had', async () => {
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
  /** Week 6 is open on this phone, with a set on day 2 that was never confirmed. */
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
    ]);
  }

  it('sends it on the next launch, and then counts it sent', async () => {
    await leftUnsent();
    const { client, putDayLog } = fakeServer();
    const { sink } = await mount(client);

    await waitFor(() => expect(putDayLog).toHaveBeenCalledTimes(1), { timeout: 3000 });
    const sent = (putDayLog.mock.calls[0] as unknown as [number, number, DayLog])[2];
    expect(sent.entries[0]).toMatchObject({ slotId: 's1', sets: [{ weightKg: 30, reps: 10 }] });
    await waitFor(() => expect(sink.state.unsent).toEqual({}));
  });

  it('keeps it unsent when the send fails', async () => {
    await leftUnsent();
    const { client, putDayLog } = fakeServer(async () => {
      throw new ApiError(400, 'bad_request', 'no');
    });
    const { sink } = await mount(client);

    await waitFor(() => expect(putDayLog).toHaveBeenCalledTimes(1), { timeout: 3000 });
    await new Promise((r) => setTimeout(r, 200));
    expect(sink.state.unsent).toEqual({ '6:2': 1 });
  });
});

describe('sendFailure', () => {
  const ok = { status: 'success' as const, error: null };
  const refused = { status: 'error' as const, error: new ApiError(400, 'bad_request', 'no') };
  const offline = { status: 'error' as const, error: new ApiError(0, 'offline', 'Network request failed') };
  const sending = { status: 'pending' as const, error: null };

  it('says why the latest send gave up while the day is unsent', () => {
    expect(sendFailure(true, [refused])).toBe('failed');
    expect(sendFailure(true, [offline])).toBe('offline');
    expect(sendFailure(true, [ok, offline])).toBe('offline');
  });

  it('is failed for anything that is not a missing answer', () => {
    expect(sendFailure(true, [{ status: 'error', error: new TypeError('x') }])).toBe('failed');
    expect(sendFailure(true, [{ status: 'error', error: new ApiError(503, 'unavailable', 'down') }])).toBe('failed');
  });

  it('keeps saying why while the next try is in flight', () => {
    expect(sendFailure(true, [offline, sending])).toBe('offline');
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
