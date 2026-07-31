import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { NavigationContainer } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import './global.css';

import { ErrorBoundary } from '@/components/error-boundary';
import { Tabs } from '@/navigation/tabs';
import { StoreProvider, useStore } from '@/store/store';
import { ColourwayProvider, useColourway } from '@/theme/colourway';

SplashScreen.preventAutoHideAsync();

/**
 * The app root.
 *
 * This was `src/app/_layout.tsx` when `expo-router` owned the entry point. The
 * provider tree is unchanged and the order is still load-bearing in both
 * directions — see the comment on `BottomSheetModalProvider` below, and
 * `src/test-utils.tsx`, which mirrors this file and breaks if the two drift.
 *
 * `SafeAreaProvider` is explicit now. `expo-router` mounted one for us; React
 * Navigation does not, and every `useSafeAreaInsets` in the app reads through it.
 */
export default function App() {
  return (
    // Required by react-native-gesture-handler, and required *outermost* — the
    // exercise sheet's drag-to-dismiss and swipe-between-lifts are gestures, and
    // without this root they do not fail loudly, they simply never fire.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ErrorBoundary>
          <ColourwayProvider>
            <StoreProvider>
              {/* Hosts the exercise sheet's portal, and its position in this tree is
                  load-bearing in **two** directions.

                  Above the navigator: the sheet's container becomes the full window,
                  so there is no container-to-window offset left for anything to
                  measure wrong — the cause, in turn, of the sheet's sizing bug, its
                  keyboard bug and its keyboard lift overshoot.

                  Below `StoreProvider` and `ColourwayProvider`: `@gorhom/portal` is
                  not a React `createPortal` — there is no such thing in React Native.
                  It re-renders the children at *this* position in the tree, so the
                  sheet's contents see the context available **here**, not the context
                  available where `<ExerciseSheet>` is written. Hoisted above
                  `StoreProvider`, `HeroCard` throws `useStoreActions must be used
                  inside <StoreProvider>`. Any provider the sheet needs has to be
                  above this line. */}
              <BottomSheetModalProvider>
                <Shell />
              </BottomSheetModalProvider>
            </StoreProvider>
          </ColourwayProvider>
        </ErrorBoundary>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function Shell() {
  const { ready } = useStore();
  const { scheme, ready: colourwayReady } = useColourway();

  // Hold the splash until the stored plan and log are back from AsyncStorage,
  // so the app never flashes an empty week before rehydrating. The colourway is
  // read from the same storage and gated the same way — otherwise a cold start
  // paints the default palette for a frame and then corrects itself, which is a
  // visible colour flash rather than a subtle one.
  useEffect(() => {
    if (ready && colourwayReady) SplashScreen.hideAsync();
  }, [ready, colourwayReady]);

  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <NavigationContainer>
        <Tabs />
      </NavigationContainer>
    </>
  );
}
