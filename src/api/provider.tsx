import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { focusManager, onlineManager, type Query } from '@tanstack/react-query';
import { type AsyncStorage as Storage, type PersistedClient, PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import React, { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { createClient } from './client';
import { ClientProvider, queryKeys, makeQueryClient, isTransient } from './query';
import { refusedStore } from './refused';

// React Query learns about the network and the app's foreground from these; on
// its own it knows neither in React Native. Paused mutations resume when the
// phone comes back online, and stale reads refresh when the app is opened.
onlineManager.setEventListener((setOnline) =>
  NetInfo.addEventListener((state) => setOnline(state.isConnected !== false)),
);

/** The server answered that what was read is not there (or not this phone's), as opposed to not answering. */
const gone = (e: unknown) => e != null && !isTransient(e);

/**
 * What is kept on the phone: every read that holds data, unless the server answered
 * that it is gone. React Query's default keeps only reads that last succeeded, so a read
 * that failed with the server down dropped what it had, and the next start without a
 * server had none: the week's unplanned days showed as Rest. The library is kept
 * whatever the failure, since nothing can be drawn without one.
 */
export const shouldKeep = (q: Query) =>
  q.state.data !== undefined && (q.queryKey[0] === queryKeys.library[0] || !gone(q.state.error));

/**
 * A kept read whose last attempt failed is saved as the read it last was, so a start
 * after a failed read sees what a start after a good one sees, and reads it again.
 */
function asLastRead(client: PersistedClient): PersistedClient {
  const queries = client.clientState.queries.map((q) =>
    q.state.status === 'error' && q.state.data !== undefined
      ? { ...q, state: { ...q.state, status: 'success' as const, error: null, fetchFailureCount: 0, fetchFailureReason: null } }
      : q,
  );
  return { ...client, clientState: { ...client.clientState, queries } };
}

/** The cache's copy on the phone, under one key. */
export const makePersister = (storage: Storage) =>
  createAsyncStoragePersister({ storage, key: 'workouter:query', serialize: (c) => JSON.stringify(asLastRead(c)) });

/**
 * The API, for everything inside it. The cache, sends waiting to go included,
 * is kept on the phone: a day logged offline in the gym is sent when the
 * network is back, even after the app was closed in between.
 */
export function ApiProvider({
  baseUrl,
  token,
  children,
}: {
  baseUrl: string;
  token?: string;
  children: React.ReactNode;
}) {
  const [{ client, queryClient, persister }] = useState(() => {
    const client = createClient({ baseUrl, token });
    const queryClient = makeQueryClient(client);
    // Watching starts before the first request, so a refusal is never missed.
    refusedStore(queryClient);
    return {
      client,
      queryClient,
      persister: makePersister(AsyncStorage),
    };
  });

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => focusManager.setFocused(s === 'active'));
    return () => sub.remove();
  }, []);

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{ persister, maxAge: 7 * 24 * 60 * 60 * 1000, dehydrateOptions: { shouldDehydrateQuery: shouldKeep } }}
      // Sends that were waiting when the app closed go now, with the functions
      // registered in makeQueryClient.
      onSuccess={() => queryClient.resumePausedMutations()}
    >
      <ClientProvider value={client}>{children}</ClientProvider>
    </PersistQueryClientProvider>
  );
}
