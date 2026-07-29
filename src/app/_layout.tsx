import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { NativeTabs } from 'expo-router/unstable-native-tabs';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import '../../global.css';

import { ErrorBoundary } from '@/components/error-boundary';
import { StoreProvider, useStore } from '@/store/store';
import { ColourwayProvider, useColourway } from '@/theme/colourway';
import { paletteColor } from '@/theme/palettes';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    // Required by react-native-gesture-handler, and required *outermost* — the
    // exercise sheet's drag-to-dismiss and swipe-between-lifts are gestures, and
    // without this root they do not fail loudly, they simply never fire.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ErrorBoundary>
        <ColourwayProvider>
          <StoreProvider>
            {/* Hosts the exercise sheet's portal, and its position in this tree is
                load-bearing in **two** directions.

                Above `NativeTabs`: the sheet's container becomes the full window,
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
    </GestureHandlerRootView>
  );
}

function Shell() {
  const { ready } = useStore();
  const { colourway, scheme, ready: colourwayReady } = useColourway();

  // NativeTabs is a native view: it takes colour *values*, not class names, so
  // this is one of the few legitimate reads straight out of the palette.
  const colour = (slot: Parameters<typeof paletteColor>[2]) =>
    paletteColor(colourway, scheme, slot);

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
      <NativeTabs
        backgroundColor={colour('surface')}
        indicatorColor={colour('state')}
        tintColor={colour('ink')}
        labelStyle={{ color: colour('mark'), selected: { color: colour('ink') } }}>
        <NativeTabs.Trigger name="index">
          <NativeTabs.Trigger.Label>This Week</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon
            md={{ default: 'fitness_center', selected: 'fitness_center' }}
            sf="figure.strengthtraining.traditional"
          />
        </NativeTabs.Trigger>

        <NativeTabs.Trigger name="history">
          <NativeTabs.Trigger.Label>History</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon
            md={{ default: 'history', selected: 'history' }}
            sf="clock.arrow.circlepath"
          />
        </NativeTabs.Trigger>

        <NativeTabs.Trigger name="import">
          <NativeTabs.Trigger.Label>Import</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon
            md={{ default: 'input', selected: 'input' }}
            sf="square.and.arrow.down"
          />
        </NativeTabs.Trigger>
      </NativeTabs>
    </>
  );
}
