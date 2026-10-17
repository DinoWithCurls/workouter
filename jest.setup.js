// Native modules with no JS implementation under Jest. Only true native
// boundaries are mocked here, never app code, so tests assert against the real app.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// NetInfo reads the device's network through a native module; the library ships
// its own mock.
jest.mock('@react-native-community/netinfo', () =>
  require('@react-native-community/netinfo/jest/netinfo-mock.js'),
);

// The movement library comes from the server in the app. Tests never reach one, so
// every test starts with a full copy held, as the app is once it has read the server.
require('@/data').setLibrary(require('@/data/__fixtures__/library.json'));
