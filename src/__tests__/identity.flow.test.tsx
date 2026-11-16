import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen } from '@testing-library/react-native';

import * as query from '@/api/query';
import App from '../../App';
import { getAndroidId } from '../../modules/device-id';
import library from '@/data/__fixtures__/library.json';
import { validPlanJson } from '@/schema/__fixtures__/plan';
import { exerciseKey } from '@/store/log';

// The safe-area provider draws nothing until the native side reports insets.
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);

// The stylesheet is compiled by Metro; Jest has no loader for it.
jest.mock('../../global.css', () => ({}));

/**
 * A new build on a phone that already holds data: the first request enrols the phone,
 * and nothing the previous build stored is lost. The real app root runs; only the
 * network is faked.
 */

const saved = { key: process.env.EXPO_PUBLIC_APP_KEY, fetch: globalThis.fetch };
const clients: ReturnType<typeof query.makeQueryClient>[] = [];
let requests: { url: string; authorization: string | undefined }[];

beforeEach(() => {
  process.env.EXPO_PUBLIC_APP_KEY = 'build-key';
  (getAndroidId as jest.Mock).mockReturnValue('phone-id');
  requests = [];
  // The app builds its own query client, whose cache timers would keep Jest alive.
  const make = query.makeQueryClient;
  jest.spyOn(query, 'makeQueryClient').mockImplementation((c) => {
    const qc = make(c);
    clients.push(qc);
    return qc;
  });
  globalThis.fetch = jest.fn(async (url: string, init?: { headers?: Record<string, string> }) => {
    requests.push({ url, authorization: init?.headers?.Authorization });
    const body = url.endsWith('/v1/library') ? library : url.endsWith('/v1/weeks') ? { weeks: [] } : {};
    return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }) as unknown as typeof fetch;
});

afterEach(() => {
  jest.restoreAllMocks();
  for (const qc of clients.splice(0)) {
    qc.getMutationCache().getAll().forEach((m) => m.destroy());
    qc.clear();
  }
  if (saved.key === undefined) delete process.env.EXPO_PUBLIC_APP_KEY;
  else process.env.EXPO_PUBLIC_APP_KEY = saved.key;
  globalThis.fetch = saved.fetch;
});

const draft = {
  week: 3,
  generalNotes: '',
  exercises: { [exerciseKey(1, 0)]: { sets: [{ weightKg: 35, reps: 10 }], notes: 'felt fine' } },
};

/** What the previous build left on the phone: the store's records and its cached reads, a day old. */
async function previousBuild() {
  const stored = [
    ['workouter:plan:3', JSON.stringify(validPlanJson)],
    ['workouter:weeks', JSON.stringify([3])],
    ['workouter:currentWeek', '3'],
    ['workouter:draft:3', JSON.stringify(draft)],
  ] as [string, string][];
  await AsyncStorage.clear();
  await AsyncStorage.multiSet(stored);
  const at = Date.now() - 24 * 60 * 60 * 1000;
  const cache = {
    timestamp: at,
    buster: '',
    clientState: {
      mutations: [],
      queries: [
        {
          queryKey: ['library'],
          queryHash: '["library"]',
          state: { data: library, dataUpdatedAt: at, dataUpdateCount: 1, error: null, errorUpdateCount: 0, errorUpdatedAt: 0, fetchFailureCount: 0, fetchFailureReason: null, fetchMeta: null, isInvalidated: false, status: 'success', fetchStatus: 'idle' },
        },
      ],
    },
  };
  await AsyncStorage.setItem('workouter:query', JSON.stringify(cache));
  return stored;
}

it('new build, old storage, first request enrols and the records are intact', async () => {
  const stored = await previousBuild();

  await render(<App />);
  await screen.findByRole('header', { name: 'Week 3' });

  expect(requests.length).toBeGreaterThan(0);
  expect(requests[0].authorization).toBe('Bearer build-key:phone-id');
  for (const r of requests) expect(r.authorization).toBe('Bearer build-key:phone-id');
  for (const [k, v] of stored) expect(await AsyncStorage.getItem(k)).toBe(v);
});

it('sends no Authorization header on a build with no key', async () => {
  delete process.env.EXPO_PUBLIC_APP_KEY;
  await previousBuild();

  await render(<App />);
  await screen.findByRole('header', { name: 'Week 3' });

  expect(requests.length).toBeGreaterThan(0);
  for (const r of requests) expect(r.authorization).toBeUndefined();
});
