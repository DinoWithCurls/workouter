import { act, render, type RenderOptions } from '@testing-library/react-native';
import React from 'react';
import { SafeAreaProvider, type Metrics } from 'react-native-safe-area-context';

import { LookProvider } from '@/theme/look';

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
 * Render a component with the look it draws in and the phone's insets.
 * `LookProvider` paints the palette variables, and `useLook` throws outside it.
 *
 * `StoreProvider` is deliberately not here: components take data as props and reach
 * into the store only for actions, so tests that care about those mock
 * `@/store/store` and assert the calls. A test of the whole app uses
 * `renderApp` from `@/test-app`.
 */
export function renderWithProviders(
  ui: React.ReactElement,
  options?: Omit<RenderOptions, 'wrapper'>,
) {
  // `render` is async as of RNTL 14 and must be awaited (forgetting shows up as
  // `getByText is not a function`); `fireEvent` is async too.
  return render(ui, {
    wrapper: ({ children }) => (
      <SafeAreaProvider initialMetrics={METRICS}>
        <LookProvider>{children}</LookProvider>
      </SafeAreaProvider>
    ),
    ...options,
  });
}

/**
 * Moves Jest's fake clock on by `ms` in steps, so the app renders between them as it
 * does on a phone: a timer set by an effect can only start once that render is done.
 */
export async function advance(ms: number) {
  for (let t = 0; t < ms; t += 250) await act(async () => jest.advanceTimersByTimeAsync(Math.min(250, ms - t)));
}

export * from '@testing-library/react-native';
