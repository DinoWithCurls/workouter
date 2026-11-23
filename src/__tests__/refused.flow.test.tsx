import AsyncStorage from '@react-native-async-storage/async-storage';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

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
 * A server that answers 401 to a phone it does not know, against the real app root:
 * only the network is faked. What the phone says must tell that apart from a server
 * that does not answer.
 */

const saved = { key: process.env.EXPO_PUBLIC_APP_KEY, fetch: globalThis.fetch };
const clients: ReturnType<typeof query.makeQueryClient>[] = [];
/** How the faked server answers: `down` throws as a phone with no route does. */
let answer: 'refuse' | 'down' | 'ok';

beforeEach(() => {
  process.env.EXPO_PUBLIC_APP_KEY = 'build-key';
  (getAndroidId as jest.Mock).mockReturnValue('phone-id');
  answer = 'refuse';
  // The app builds its own query client, whose cache timers would keep Jest alive.
  const make = query.makeQueryClient;
  jest.spyOn(query, 'makeQueryClient').mockImplementation((c) => {
    const qc = make(c);
    clients.push(qc);
    return qc;
  });
  globalThis.fetch = jest.fn(async (url: string) => {
    if (answer === 'down') throw new TypeError('Network request failed');
    if (answer === 'refuse') {
      return new Response(JSON.stringify({ error: { code: 'unauthorized', message: 'missing or wrong bearer token' } }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    const body = url.endsWith('/v1/library') ? library : url.endsWith('/v1/weeks') ? { weeks: [] } : {};
    return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }) as unknown as typeof fetch;
});

afterEach(async () => {
  // Unmounted first: the send loop re-arms its own retry while the app is mounted.
  await cleanup();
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


const afterRetries = { timeout: 15_000 };

it("start gate: a refused phone with nothing stored is told the server doesn't know it", async () => {
  await AsyncStorage.clear();

  await render(<App />);

  expect(await screen.findByRole('header', { name: "This app is set up for another phone" })).toBeOnTheScreen();
  expect(screen.getByText('Anything you log here stays on this phone.')).toBeOnTheScreen();
  expect(screen.queryByText('Can’t reach the server')).not.toBeOnTheScreen();
});

it("start gate: a server that does not answer still says it can't be reached", async () => {
  answer = 'down';
  await AsyncStorage.clear();

  await render(<App />);

  expect(await screen.findByRole('header', { name: 'Can’t reach the server' }, afterRetries)).toBeOnTheScreen();
  expect(screen.queryByText("This app is set up for another phone")).not.toBeOnTheScreen();
}, 20_000); // no answer is retried three times, about 7 s, before the gate gives up

it('a phone with a stored week keeps showing it, says it is refused, and the notice goes once it is let in', async () => {
  await previousBuild();

  await render(<App />);
  await screen.findByRole('header', { name: 'Week 3' });

  expect(await screen.findByText(/This app is set up for another phone\. Sets you log wait on this phone\./)).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: 'Week 3' })).toBeOnTheScreen();
  expect(screen.queryByText('Can’t reach the server')).not.toBeOnTheScreen();

  answer = 'ok';
  await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));

  await waitFor(() => expect(screen.queryByText(/set up for another phone/)).not.toBeOnTheScreen());
  expect(screen.getByRole('header', { name: 'Week 3' })).toBeOnTheScreen();
});
