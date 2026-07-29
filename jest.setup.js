/**
 * Native modules that have no JS implementation under Jest.
 *
 * Kept to the genuine boundaries only. Mocking anything of ours here would make
 * the component tests assert against fakes rather than the app, which is how a
 * suite gets to 100% green while the screen is broken — the exact failure mode
 * these tests exist to close.
 */

// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

/**
 * `BottomSheetTextInput` reads the enclosing sheet's context and throws without
 * one, so `HeroCard` — which only ever renders inside the sheet in the app — cannot
 * be mounted on its own. Swapped for a plain `TextInput`, which is exactly what it
 * wraps; the focus reporting it adds is sheet behaviour, tested at the sheet.
 */
jest.mock('@gorhom/bottom-sheet', () => ({
  ...jest.requireActual('@gorhom/bottom-sheet'),
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  BottomSheetTextInput: require('react-native').TextInput,
}));

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(),
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
