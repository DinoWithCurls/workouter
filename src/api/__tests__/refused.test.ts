import { QueryClient } from '@tanstack/react-query';

import { ApiError } from '../client';
import { isRefused, refusedStore } from '../refused';

const clients: QueryClient[] = [];
const client = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity, retry: false } } });
  clients.push(qc);
  return qc;
};

// A built mutation keeps a clean-up timer that would hold Jest open.
afterEach(() => {
  for (const qc of clients.splice(0)) {
    qc.getMutationCache().getAll().forEach((m) => m.destroy());
    qc.clear();
  }
});
const read = (qc: QueryClient, key: string, result: () => Promise<unknown>) =>
  qc.fetchQuery({ queryKey: [key], queryFn: result, staleTime: 0 }).catch(() => {});

const unknown = new ApiError(401, 'unauthorized', 'missing or wrong bearer token');

it('knows a 401 and nothing else as a refusal', () => {
  expect(isRefused(unknown)).toBe(true);
  for (const status of [0, 400, 403, 404, 429, 500, 503]) expect(isRefused(new ApiError(status, 'x', 'x'))).toBe(false);
  expect(isRefused(new Error('x'))).toBe(false);
  expect(isRefused(null)).toBe(false);
});

describe('refusedStore', () => {
  it('is set by a read that was refused, and cleared by a later read that worked', async () => {
    const qc = client();
    const store = refusedStore(qc);
    expect(store.get()).toBe(false);

    await read(qc, 'weeks', () => Promise.reject(unknown));
    expect(store.get()).toBe(true);

    await read(qc, 'library', async () => ({}));
    expect(store.get()).toBe(false);
  });

  it('is set by a send that was refused, and cleared by a send that worked', async () => {
    const qc = client();
    const store = refusedStore(qc);
    await qc.getMutationCache().build(qc, { mutationFn: () => Promise.reject(unknown) }).execute(undefined).catch(() => {});
    expect(store.get()).toBe(true);
    await qc.getMutationCache().build(qc, { mutationFn: async () => 'ok' }).execute(undefined);
    expect(store.get()).toBe(false);
  });

  it('is not set by no answer or a server error', async () => {
    const qc = client();
    const store = refusedStore(qc);
    await read(qc, 'a', () => Promise.reject(new ApiError(0, 'offline', 'Network request failed')));
    await read(qc, 'b', () => Promise.reject(new ApiError(500, 'http_500', 'down')));
    await read(qc, 'c', () => Promise.reject(new TypeError('x')));
    expect(store.get()).toBe(false);
  });

  it('stays set through a failure that is not a refusal', async () => {
    const qc = client();
    const store = refusedStore(qc);
    await read(qc, 'a', () => Promise.reject(unknown));
    await read(qc, 'b', () => Promise.reject(new ApiError(0, 'offline', 'Network request failed')));
    expect(store.get()).toBe(true);
  });

  it('tells its listeners when it changes, and only then', async () => {
    const qc = client();
    const store = refusedStore(qc);
    const heard = jest.fn();
    const stop = store.subscribe(heard);
    await read(qc, 'a', () => Promise.reject(unknown));
    await read(qc, 'b', () => Promise.reject(unknown));
    expect(heard).toHaveBeenCalledTimes(1);
    stop();
    await read(qc, 'c', async () => ({}));
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it('is one store per client', () => {
    const qc = client();
    expect(refusedStore(qc)).toBe(refusedStore(qc));
  });
});
