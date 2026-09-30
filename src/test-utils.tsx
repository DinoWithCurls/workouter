import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { render, type RenderOptions } from '@testing-library/react-native';
import React from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, type Metrics } from 'react-native-safe-area-context';

import { ColourwayProvider } from '@/theme/colourway';

/**
 * A phone's worth of insets. Without `initialMetrics` the provider waits for a native
 * measurement that never arrives under Jest, and anything reading insets throws "No
 * safe area value available". Real numbers rather than zeroes, so bottom padding is
 * testable.
 */
const METRICS: Metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

/**
 * Render a component with the providers the app gives it, in the same order as
 * `App.tsx` (the order matters):
 *
 * - `ColourwayProvider` paints the palette variables, and `useColourway` throws
 *   outside it.
 * - `BottomSheetModalProvider` hosts sheet content through a portal that re-renders
 *   children at the host's position, so anything the sheet consumes must sit above
 *   it, as in the app.
 *
 * `StoreProvider` is deliberately not here: components take data as props and reach
 * into the store only for actions, so tests that care about those mock
 * `@/store/store` and assert the calls.
 */
export function renderWithProviders(
  ui: React.ReactElement,
  options?: Omit<RenderOptions, 'wrapper'>,
) {
  // `render` is async as of RNTL 14 and must be awaited (forgetting shows up as
  // `getByText is not a function`); `fireEvent` is async too.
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
