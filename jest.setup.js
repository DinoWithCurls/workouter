/**
 * Native modules that have no JS implementation under Jest.
 *
 * Kept to the genuine boundaries only. Mocking anything of ours here would make
 * the component tests assert against fakes rather than the app, which is how a
 * suite gets to 100% green while the screen is broken — the exact failure mode
 * these tests exist to close.
 */

/**
 * Gesture Handler installs itself onto a native module that does not exist under
 * Jest, so `GestureHandlerRootView` throws `.install is not a function` — which
 * says nothing about gestures. The library ships its own setup for exactly this;
 * it is the boundary, not a stand-in for any of our code.
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
require('react-native-gesture-handler/jestSetup');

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
/**
 * `BottomSheetScrollView` builds a Reanimated scroll handler, and Reanimated's
 * worklet plumbing is not installed under Jest — it throws out of `useHandler`
 * before anything renders. Swapped for the plain `ScrollView` it wraps.
 *
 * Both swaps here trade away *sheet* behaviour — keyboard-aware focus reporting
 * and scroll-position arbitration — and keep the rendering. That is the right side
 * of the line for these tests, which assert what a sheet puts on screen and when.
 * Gesture arbitration and keyboard insets are the two things this environment
 * genuinely cannot answer, and they belong on a device.
 */
jest.mock('@gorhom/bottom-sheet', () => ({
  ...jest.requireActual('@gorhom/bottom-sheet'),
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  BottomSheetTextInput: require('react-native').TextInput,
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  BottomSheetScrollView: require('react-native').ScrollView,
}));

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(),
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
