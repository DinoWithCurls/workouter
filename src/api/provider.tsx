import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { defaultShouldDehydrateQuery, focusManager, onlineManager, type Query } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import React, { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { createClient } from './client';
import { ClientProvider, keys, makeQueryClient } from './query';

// React Query learns about the network and the app's foreground from these; on
// its own it knows neither in React Native. Paused mutations resume when the
// phone comes back online, and stale reads refresh when the app is opened.
onlineManager.setEventListener((setOnline) =>
  NetInfo.addEventListener((state) => setOnline(state.isConnected !== false)),
);

/**
 * What is kept on the phone: what the default keeps (reads that last succeeded), and
 * the library whenever it holds one. A read that fails offline leaves the library it
 * had in place, and the default would then drop it, so the next start without a
 * server would have none.
 */
export const shouldKeep = (q: Query) =>
  defaultShouldDehydrateQuery(q) || (q.queryKey[0] === keys.library[0] && q.state.data !== undefined);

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
    return {
      client,
      queryClient: makeQueryClient(client),
      persister: createAsyncStoragePersister({ storage: AsyncStorage, key: 'workouter:query' }),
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
