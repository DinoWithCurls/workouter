import { createNavigationContainerRef, NavigationContainer } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import './global.css';

import { ApiProvider } from '@/api/provider';
import { ErrorBoundary } from '@/components/error-boundary';
import { LibraryGate, useLibraryGate } from '@/components/library-gate';
import { ReadyBanner } from '@/components/planning/ready-banner';
import { Navigation } from '@/navigation/tabs';
import { FirstRunGate } from '@/screens/first-run';
import { PrefsProvider } from '@/store/prefs';
import { StoreProvider, useStore } from '@/store/store';
import { PlanningProvider } from '@/sync/planning';
import { ServerSync } from '@/sync/server-sync';
import { LookProvider, useLook } from '@/theme/look';

SplashScreen.preventAutoHideAsync();

// The banner reads which screen is showing, and opens the plan from outside the navigator.
const navigation = createNavigationContainerRef();

// On a phone over USB, `adb reverse tcp:8080 tcp:8080` makes the Mac's API its localhost.
const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8080';

/**
 * The app root. Provider order is load-bearing: everything below `ApiProvider` can
 * read the API's cache, and `Shell` reads the store and the look. Nothing below
 * `LibraryGate` renders until the movement library is held. `src/test-app.tsx` mirrors it.
 *
 * `SafeAreaProvider` is explicit because React Navigation does not mount one, and
 * every `useSafeAreaInsets` in the app reads through it.
 */
export default function App() {
  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <ApiProvider baseUrl={API_URL}>
          <LookProvider>
            <PrefsProvider>
              <StoreProvider>
                <Shell />
              </StoreProvider>
            </PrefsProvider>
          </LookProvider>
        </ApiProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}

function Shell() {
  const { ready } = useStore();
  const { scheme, ready: lookReady } = useLook();
  const library = useLibraryGate();

  // Hold the splash until the stored plan and log are back from AsyncStorage, so the
  // app never flashes an empty week. The look is gated the same way, otherwise a
  // cold start paints the default palette for a frame and then corrects itself. So is
  // the library: the cache is restored and a first read has answered, or failed.
  useEffect(() => {
    if (ready && lookReady && library.status !== 'loading') SplashScreen.hideAsync();
  }, [ready, lookReady, library.status]);

  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <LibraryGate gate={library}>
        <PlanningProvider>
          <ServerSync />
          <NavigationContainer ref={navigation}>
            <Navigation />
            <FirstRunGate navigation={navigation} />
            <ReadyBanner navigation={navigation} />
          </NavigationContainer>
        </PlanningProvider>
      </LibraryGate>
    </>
  );
}
