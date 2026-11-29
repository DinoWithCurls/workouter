import { QueryClient } from '@tanstack/react-query';
import { persistQueryClientRestore, persistQueryClientSave } from '@tanstack/react-query-persist-client';

import { ApiError } from '../client';
import { makePersister, shouldKeep } from '../provider';
import { queryKeys } from '../query';

/** The phone's storage, for one test. */
const phone = () => {
  const m = new Map<string, string>();
  return {
    getItem: async (k: string) => m.get(k) ?? null,
    setItem: async (k: string, v: string) => void m.set(k, v),
    removeItem: async (k: string) => void m.delete(k),
  };
};
type Phone = ReturnType<typeof phone>;

/**
 * One start of the app: the cache restored from the phone, `run`, then the cache saved
 * as the provider saves it. No garbage-collection timer, so nothing outlives the test.
 */
async function start(storage: Phone, run: (qc: QueryClient) => Promise<unknown> = async () => {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  await persistQueryClientRestore({ queryClient: qc, persister: makePersister(storage) });
  await run(qc);
  await persistQueryClientSave({
    queryClient: qc,
    persister: makePersister(storage),
    dehydrateOptions: { shouldDehydrateQuery: shouldKeep },
  });
  return qc;
}

const serverDown = new ApiError(0, 'network', 'connection refused');

const failRead = (qc: QueryClient, queryKey: readonly unknown[], e: Error = serverDown) =>
  qc.fetchQuery({ queryKey, queryFn: () => Promise.reject(e), staleTime: 0, retry: false }).catch(() => {});

const week = { week: 7, days: [{ day: 1, plan: 'ready' }, { day: 3, plan: 'none' }] };
const library = { movements: [], implements: {} };

it('keeps the week through two starts with the server down', async () => {
  const storage = phone();
  await start(storage, async (qc) => qc.setQueryData(queryKeys.week(7), week));
  await start(storage, (qc) => failRead(qc, queryKeys.week(7)));
  const qc = await start(storage, (qc) => failRead(qc, queryKeys.week(7)));

  expect(qc.getQueryData(queryKeys.week(7))).toEqual(week);
});

it('restores a read that failed as the read it last was, and stale', async () => {
  const storage = phone();
  await start(storage, async (qc) => qc.setQueryData(queryKeys.weeks, { weeks: [] }));
  await start(storage, (qc) => failRead(qc, queryKeys.weeks));
  const qc = await start(storage);

  const state = qc.getQueryState(queryKeys.weeks)!;
  expect(state.status).toBe('success');
  expect(state.error).toBeNull();
  expect(qc.getQueryCache().find({ queryKey: queryKeys.weeks })!.isStale()).toBe(true);
});

it('keeps a read the server failed on, or asked to wait for', async () => {
  const storage = phone();
  await start(storage, async (qc) => {
    qc.setQueryData(queryKeys.profile, { name: 'x' });
    qc.setQueryData(queryKeys.weeks, { weeks: [] });
  });
  const qc = await start(storage, async (qc) => {
    await failRead(qc, queryKeys.profile, new ApiError(503, 'unavailable', 'down'));
    await failRead(qc, queryKeys.weeks, new ApiError(429, 'rate_limited', 'wait'));
  });

  expect(qc.getQueryData(queryKeys.profile)).toEqual({ name: 'x' });
  expect(qc.getQueryData(queryKeys.weeks)).toEqual({ weeks: [] });
});

it('drops a read the server answered is gone', async () => {
  const storage = phone();
  await start(storage, async (qc) => qc.setQueryData(queryKeys.week(7), week));
  await start(storage, (qc) => failRead(qc, queryKeys.week(7), new ApiError(404, 'not_found', 'no such week')));
  const qc = await start(storage);

  expect(qc.getQueryData(queryKeys.week(7))).toBeUndefined();
});

it('keeps the library whatever the failure', async () => {
  const storage = phone();
  await start(storage, async (qc) => qc.setQueryData(queryKeys.library, library));
  await start(storage, (qc) => failRead(qc, queryKeys.library, new ApiError(401, 'unauthorized', 'bad token')));
  const qc = await start(storage);

  expect(qc.getQueryData(queryKeys.library)).toEqual(library);
});

it('does not keep a read it never had', async () => {
  const storage = phone();
  await start(storage, async (qc) => {
    await failRead(qc, queryKeys.library);
    await failRead(qc, queryKeys.week(7));
  });
  const qc = await start(storage);

  // Not even as a failure: a library restored as failed would put up Server needed at once.
  expect(qc.getQueryCache().find({ queryKey: queryKeys.library })).toBeUndefined();
  expect(qc.getQueryCache().find({ queryKey: queryKeys.week(7) })).toBeUndefined();
});
