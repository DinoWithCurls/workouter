import { render, type RenderOptions } from '@testing-library/react-native';
import React from 'react';

import { ColourwayProvider } from '@/theme/colourway';

/**
 * Render a component with the providers the app actually gives it.
 *
 * Use this rather than `render` directly. Components read the palette through
 * `useColourway`, which throws outside its provider — so a bare `render` fails on
 * a context that is always present in the real app, and every test file would
 * otherwise grow its own copy of this wrapper.
 *
 * `StoreProvider` is deliberately **not** here. Components take their data as
 * props and only reach into the store for *actions*, so a test that cares about
 * those should mock `@/store/store` and assert the calls — which is both a
 * sharper assertion and faster than driving a real store through AsyncStorage.
 */
export function renderWithProviders(
  ui: React.ReactElement,
  options?: Omit<RenderOptions, 'wrapper'>,
) {
  // `render` is async as of RNTL 14 — it returns a Promise of the queries, so this
  // must be awaited. Forgetting to shows up as `getByText is not a function`
  // rather than anything mentioning promises. `fireEvent` is async too.
  return render(ui, {
    wrapper: ({ children }) => <ColourwayProvider>{children}</ColourwayProvider>,
    ...options,
  });
}

export * from '@testing-library/react-native';
