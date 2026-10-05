// Native modules with no JS implementation under Jest. Only true native
// boundaries are mocked here, never app code, so tests assert against the real app.

// Gesture Handler installs itself onto a native module that does not exist under
// Jest; the library ships its own setup for this.
require('react-native-gesture-handler/jestSetup');

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// `BottomSheetTextInput` throws without an enclosing sheet context, and
// `BottomSheetScrollView` needs Reanimated worklet plumbing that Jest lacks. Both
// are swapped for the plain RN components they wrap: sheet behaviour (keyboard
// focus reporting, gesture arbitration) is left to device testing, rendering stays.
jest.mock('@gorhom/bottom-sheet', () => ({
  ...jest.requireActual('@gorhom/bottom-sheet'),
  BottomSheetTextInput: require('react-native').TextInput,
  BottomSheetScrollView: require('react-native').ScrollView,
}));

// NetInfo reads the device's network through a native module; the library ships
// its own mock.
jest.mock('@react-native-community/netinfo', () =>
  require('@react-native-community/netinfo/jest/netinfo-mock.js'),
);
