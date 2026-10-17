import { createNavigationContainerRef, NavigationContainer } from '@react-navigation/native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react-native';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Client } from '@/api/client';
import { ClientProvider, keys, makeQueryClient } from '@/api/query';
import type { Library } from '@/api/schema';
import { LibraryGate, useLibraryGate } from '@/components/library-gate';
import library from '@/data/__fixtures__/library.json';
import { ReadyBanner } from '@/components/planning/ready-banner';
import { Navigation } from '@/navigation/tabs';
import { FirstRunGate } from '@/screens/first-run';
import { PrefsProvider } from '@/store/prefs';
import { StoreProvider } from '@/store/store';
import { PlanningProvider } from '@/sync/planning';
import { ServerSync } from '@/sync/server-sync';
import { LookProvider } from '@/theme/look';

/**
 * The whole app for a UI flow test: the real navigator, look, store and sync, in
 * `App.tsx`'s order, with only the network faked. What a flow test starts from is
 * whatever it put in AsyncStorage first. The phone has read the movement library before
 * the test starts, unless `cached` says otherwise.
 */

/** A server that answers but has nothing planned, and a profile with nothing in it. */
export const emptyServer = {
  weeks: async () => ({ weeks: [] }),
  profile: async () => ({}),
  profileView: async () => ({ profile: {}, names: {} }),
  putProfile: async () => {},
  library: async () => library,
} as unknown as Client;

export const appNavigation = createNavigationContainerRef();

const metrics = {
  frame: { x: 0, y: 0, width: 412, height: 892 },
  insets: { top: 24, left: 0, right: 0, bottom: 24 },
};

let qc: QueryClient | null = null;

/**
 * What the phone kept of the library: read just now (`fresh`), read long enough ago
 * that opening the app asks the server again (`stale`), or never read (`none`).
 */
export type CachedLibrary = 'fresh' | 'stale' | 'none';

function Root() {
  const gate = useLibraryGate();
  return (
    <LibraryGate gate={gate}>
      <PlanningProvider>
        <ServerSync />
        <NavigationContainer ref={appNavigation}>
          <Navigation />
          <FirstRunGate navigation={appNavigation} />
          <ReadyBanner navigation={appNavigation} />
        </NavigationContainer>
      </PlanningProvider>
    </LibraryGate>
  );
}

export async function renderApp(server: Client = emptyServer, cached: CachedLibrary = 'fresh') {
  qc = makeQueryClient(server);
  if (cached !== 'none') {
    qc.setQueryData(keys.library, library as Library, { updatedAt: Date.now() - (cached === 'stale' ? 60_000 : 0) });
  }
  return render(
    <SafeAreaProvider initialMetrics={metrics}>
      <QueryClientProvider client={qc}>
        <ClientProvider value={server}>
          <LookProvider>
            <PrefsProvider>
              <StoreProvider>
                <Root />
              </StoreProvider>
            </PrefsProvider>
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

/**
 * Ends the slide of the screen just pushed, as the phone does: the native screen
 * reports it has appeared, which is what `transitionEnd` listens for. Jest has no
 * native side to send it.
 */
export async function finishTransition() {
  const screens = screen.container.queryAll((n) => typeof n.props.onAppear === 'function');
  const top = screens.at(-1);
  if (top) await act(async () => top.props.onAppear({ nativeEvent: {} }));
}

