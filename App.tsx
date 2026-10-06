import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { NavigationContainer } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import './global.css';

import { ApiProvider } from '@/api/provider';
import { ErrorBoundary } from '@/components/error-boundary';
import { Tabs } from '@/navigation/tabs';
import { StoreProvider, useStore } from '@/store/store';
import { ServerSync } from '@/sync/server-sync';
import { ColourwayProvider, useColourway } from '@/theme/colourway';

SplashScreen.preventAutoHideAsync();

// On a phone over USB, `adb reverse tcp:8080 tcp:8080` makes the Mac's API its localhost.
const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8080';

/**
 * The app root. Provider order is load-bearing; see the comment on
 * `BottomSheetModalProvider` below and `src/test-utils.tsx`, which mirrors this file.
 *
 * `SafeAreaProvider` is explicit because React Navigation does not mount one, and
 * every `useSafeAreaInsets` in the app reads through it.
 */
export default function App() {
  return (
    // Required by react-native-gesture-handler, and required outermost: the exercise
    // sheet's drag-to-dismiss and swipe-between-lifts are gestures that silently
    // never fire without this root.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ErrorBoundary>
          <ApiProvider baseUrl={API_URL}>
            <ColourwayProvider>
              <StoreProvider>
                {/* Hosts the exercise sheet's portal; its position here matters two ways.

                    Above the navigator: the sheet's container is then the full window,
                    so there is no container-to-window offset to measure wrong.

                    Below `StoreProvider` and `ColourwayProvider`: `@gorhom/portal`
                    re-renders children at this position in the tree (it is not a React
                    `createPortal`), so the sheet's contents see the context available
                    here, not where `<ExerciseSheet>` is written. Any provider the sheet
                    needs must be above this line. */}
                <BottomSheetModalProvider>
                  <Shell />
                </BottomSheetModalProvider>
              </StoreProvider>
            </ColourwayProvider>
          </ApiProvider>
        </ErrorBoundary>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function Shell() {
  const { ready } = useStore();
  const { scheme, ready: colourwayReady } = useColourway();

  // Hold the splash until the stored plan and log are back from AsyncStorage, so the
  // app never flashes an empty week. The colourway is gated the same way, otherwise a
  // cold start paints the default palette for a frame and then corrects itself.
  useEffect(() => {
    if (ready && colourwayReady) SplashScreen.hideAsync();
  }, [ready, colourwayReady]);

  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <ServerSync />
      <NavigationContainer>
        <Tabs />
      </NavigationContainer>
    </>
  );
}
