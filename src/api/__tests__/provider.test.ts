import { dehydrate, QueryClient } from '@tanstack/react-query';

import { shouldKeep } from '../provider';
import { keys } from '../query';

/** What goes into the copy kept on the phone, by query key. */
const kept = (qc: QueryClient, keep?: typeof shouldKeep) =>
  dehydrate(qc, keep ? { shouldDehydrateQuery: keep } : undefined).queries.map((q) => q.queryKey);

/** No garbage-collection timer, so nothing outlives the test. */
const client = () => new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });

const down = () => Promise.reject(new Error('connection refused'));

const failRead = (qc: QueryClient, queryKey: readonly unknown[]) =>
  qc.fetchQuery({ queryKey, queryFn: down, staleTime: 0, retry: false }).catch(() => {});

it('keeps the library on the phone after a read that failed offline', async () => {
  const qc = client();
  qc.setQueryData(keys.library, { movements: [], implements: {} });
  await failRead(qc, keys.library);

  expect(kept(qc)).not.toContainEqual(keys.library);
  expect(kept(qc, shouldKeep)).toContainEqual(keys.library);
});

it('does not keep a library it never had', async () => {
  const qc = client();
  await failRead(qc, keys.library);

  expect(kept(qc, shouldKeep)).not.toContainEqual(keys.library);
});

it('leaves every other read to the default', async () => {
  const qc = client();
  qc.setQueryData(keys.weeks, { weeks: [] });
  qc.setQueryData(keys.profile, { name: 'x' });
  await failRead(qc, keys.weeks);

  expect(kept(qc, shouldKeep)).toEqual(kept(qc));
});
