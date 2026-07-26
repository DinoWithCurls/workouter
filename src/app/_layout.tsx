import { NativeTabs } from 'expo-router/unstable-native-tabs';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import '../../global.css';

import { ErrorBoundary } from '@/components/error-boundary';
import { StoreProvider, useStore } from '@/store/store';
import { ColourwayProvider, useColourway } from '@/theme/colourway';
import { useTheme } from '@/theme/use-theme';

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
            <Shell />
          </StoreProvider>
        </ColourwayProvider>
      </ErrorBoundary>
    </GestureHandlerRootView>
  );
}

function Shell() {
  const { colors, dark } = useTheme();
  const { ready } = useStore();
  const { ready: colourwayReady } = useColourway();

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
      <StatusBar style={dark ? 'light' : 'dark'} />
      <NativeTabs
        backgroundColor={colors.surfaceContainer}
        indicatorColor={colors.primaryContainer}
        tintColor={colors.onPrimaryContainer}
        labelStyle={{ color: colors.onSurfaceVariant, selected: { color: colors.onSurface } }}>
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
