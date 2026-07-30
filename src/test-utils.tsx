import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { render, type RenderOptions } from '@testing-library/react-native';
import React from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, type Metrics } from 'react-native-safe-area-context';

import { ColourwayProvider } from '@/theme/colourway';

/**
 * A phone's worth of insets, so `useSafeAreaInsets` has an answer.
 *
 * Without `initialMetrics` the provider waits for a native measurement that never
 * arrives under Jest, and anything reading insets throws "No safe area value
 * available" — which reads like a missing provider even when the provider is right
 * there. Real numbers rather than zeroes: a bottom inset of 0 would quietly make
 * gesture-bar padding untestable.
 */
const METRICS: Metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

/**
 * Render a component with the providers the app actually gives it.
 *
 * Use this rather than `render` directly. The wrapper mirrors `_layout.tsx` in the
 * same order, because these are order-sensitive in ways that fail confusingly:
 *
 * - `ColourwayProvider` paints the palette variables, and `useColourway` throws
 *   outside it — so a bare `render` fails on a context that is always present in
 *   the real app.
 * - `BottomSheetModalProvider` hosts sheet content through a portal, and a portal
 *   re-renders its children at the *host's* position. Anything the sheet consumes
 *   therefore has to sit above it here exactly as it does in the app.
 *
 * `StoreProvider` is deliberately **not** here. Components take their data as
 * props and only reach into the store for *actions*, so a test that cares about
 * those should mock `@/store/store` and assert the calls — which is both a sharper
 * assertion and faster than driving a real store through AsyncStorage.
 */
export function renderWithProviders(
  ui: React.ReactElement,
  options?: Omit<RenderOptions, 'wrapper'>,
) {
  // `render` is async as of RNTL 14 — it returns a Promise of the queries, so this
  // must be awaited. Forgetting to shows up as `getByText is not a function`
  // rather than anything mentioning promises. `fireEvent` is async too.
  return render(ui, {
    wrapper: ({ children }) => (
      <GestureHandlerRootView>
        <SafeAreaProvider initialMetrics={METRICS}>
          <ColourwayProvider>
            <BottomSheetModalProvider>{children}</BottomSheetModalProvider>
          </ColourwayProvider>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    ),
    ...options,
  });
}

export * from '@testing-library/react-native';
