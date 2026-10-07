import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createNavigationContainerRef, NavigationContainer } from '@react-navigation/native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Client } from '@/api/client';
import { ClientProvider, makeQueryClient } from '@/api/query';
import { validPlanJson } from '@/schema/__fixtures__/plan';
import { StoreProvider } from '@/store/store';
import { ServerSync } from '@/sync/server-sync';
import { LookProvider } from '@/theme/look';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Navigation } from '../tabs';

/**
 * First launch, end to end: the real navigator, look, store and sync, with only the
 * network faked. A server with no planned week sends him to You › Settings, where he
 * picks a look and pastes a plan, and the plan lands on Week.
 */

// A server that answers but has nothing planned: the first-launch case.
const emptyServer = {
  weeks: async () => ({ weeks: [] }),
} as unknown as Client;

const navigation = createNavigationContainerRef();
const metrics = {
  frame: { x: 0, y: 0, width: 412, height: 892 },
  insets: { top: 24, left: 0, right: 0, bottom: 24 },
};

// The testing library unmounts after each test; the cache's timers are torn down
// here, or Jest never exits.
let qc: QueryClient;
afterEach(() => {
  qc.getMutationCache().getAll().forEach((m) => m.destroy());
  qc.clear();
});

beforeEach(async () => {
  await AsyncStorage.clear();
});

async function launch() {
  qc = makeQueryClient(emptyServer);
  const view = await render(
    <GestureHandlerRootView>
      <SafeAreaProvider initialMetrics={metrics}>
        <QueryClientProvider client={qc}>
          <ClientProvider value={emptyServer}>
            <LookProvider>
              <StoreProvider>
                <BottomSheetModalProvider>
                  <ServerSync />
                  <NavigationContainer ref={navigation}>
                    <Navigation />
                  </NavigationContainer>
                </BottomSheetModalProvider>
              </StoreProvider>
            </LookProvider>
          </ClientProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>,
  );
  await screen.findByText('No plan yet');
  return view;
}

/**
 * The tab bar is a native view with no JS to press, so the tab change goes through
 * the navigator. Everything after it is pressed as he would press it.
 */
async function openYou() {
  await act(async () =>
    navigation.navigate('Tabs', { screen: 'You', params: { screen: 'YouHome' } }),
  );
}

const lookCard = (label: string) =>
  screen.getByRole('radio', { name: new RegExp(`^${label}\\.`) });

it('picks a look and pastes a plan from You › Settings, and the plan opens on Week', async () => {
  await launch();

  await openYou();
  await fireEvent.press(screen.getByRole('button', { name: 'Settings' }));
  expect(screen.getByRole('header', { name: 'Settings' })).toBeOnTheScreen();

  // Floor is the first-launch look; choosing Ledger moves the selection and is kept.
  expect(lookCard('Floor')).toBeChecked();
  await fireEvent.press(lookCard('Ledger'));
  expect(lookCard('Ledger')).toBeChecked();
  expect(lookCard('Floor')).not.toBeChecked();
  await waitFor(async () => expect(await AsyncStorage.getItem('workouter.look')).toBe('ledger'));

  await fireEvent.press(screen.getByRole('button', { name: /Paste a plan/ }));
  expect(screen.getByText('Import a plan')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'IMPORT PLAN' })).toBeDisabled();

  await fireEvent.changeText(
    screen.getByPlaceholderText(/"week": 1/),
    JSON.stringify(validPlanJson),
  );
  const importButton = await screen.findByRole('button', { name: `IMPORT WEEK ${validPlanJson.week}` });
  await fireEvent.press(importButton);

  // Back on Week, showing the first day of the pasted plan rather than the empty state.
  await waitFor(() => expect(screen.queryByText('No plan yet')).not.toBeOnTheScreen());
  expect(navigation.getCurrentRoute()?.name).toBe('Week');
  expect(screen.getByText('Lateral Raise')).toBeOnTheScreen();
});

it('keeps the chosen look across a restart', async () => {
  const first = await launch();
  await openYou();
  await fireEvent.press(screen.getByRole('button', { name: 'Settings' }));
  await fireEvent.press(lookCard('Day colour'));
  await waitFor(async () => expect(await AsyncStorage.getItem('workouter.look')).toBe('day'));
  await first.unmount();
  qc.clear();

  await launch();
  await openYou();
  await fireEvent.press(screen.getByRole('button', { name: 'Settings' }));
  expect(lookCard('Day colour')).toBeChecked();
});

it('goes back from Paste a plan to Settings, and from Settings to You', async () => {
  await launch();
  await openYou();
  await fireEvent.press(screen.getByRole('button', { name: 'Settings' }));
  await fireEvent.press(screen.getByRole('button', { name: /Paste a plan/ }));

  await fireEvent.press(screen.getByRole('button', { name: 'Back to Settings' }));
  expect(screen.getByRole('header', { name: 'Settings' })).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: 'Back to You' }));
  expect(navigation.getCurrentRoute()?.name).toBe('YouHome');
});
