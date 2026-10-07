import { createNavigationContainerRef, NavigationContainer } from '@react-navigation/native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Client } from '@/api/client';
import { ClientProvider, makeQueryClient } from '@/api/query';
import { Navigation } from '@/navigation/tabs';
import { StoreProvider } from '@/store/store';
import { ServerSync } from '@/sync/server-sync';
import { LookProvider } from '@/theme/look';

/**
 * The whole app for a UI flow test: the real navigator, look, store and sync, in
 * `App.tsx`'s order, with only the network faked. What a flow test starts from is
 * whatever it put in AsyncStorage first.
 */

/** A server that answers but has nothing planned. */
export const emptyServer = {
  weeks: async () => ({ weeks: [] }),
} as unknown as Client;

export const appNavigation = createNavigationContainerRef();

const metrics = {
  frame: { x: 0, y: 0, width: 412, height: 892 },
  insets: { top: 24, left: 0, right: 0, bottom: 24 },
};

let qc: QueryClient | null = null;

export async function renderApp(server: Client = emptyServer) {
  qc = makeQueryClient(server);
  return render(
    <SafeAreaProvider initialMetrics={metrics}>
      <QueryClientProvider client={qc}>
        <ClientProvider value={server}>
          <LookProvider>
            <StoreProvider>
              <ServerSync />
              <NavigationContainer ref={appNavigation}>
                <Navigation />
              </NavigationContainer>
            </StoreProvider>
          </LookProvider>
        </ClientProvider>
      </QueryClientProvider>
    </SafeAreaProvider>,
  );
}

/**
 * The testing library unmounts after each test; the query cache's timers are torn
 * down here, or Jest never exits. Call it from `afterEach`.
 */
export function teardownApp() {
  qc?.getMutationCache().getAll().forEach((m) => m.destroy());
  qc?.clear();
  qc = null;
}
