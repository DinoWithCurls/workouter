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

// The share sheet and the file system are native. The share sheet is there and does
// nothing until a test says otherwise; files live in memory.
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => {}),
}));
jest.mock('expo-file-system', () => require('@/lib/__fixtures__/file-system'));

// Light or dark is the phone's setting. Tests switch it with `setPhoneScheme`
// (`@/test-phone`); each one starts in light.
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: () => require('@/test-phone').usePhoneScheme(),
}));
beforeEach(() => require('@/test-phone').resetPhoneScheme());

// The phone's ID comes from a local native module. Under Jest every test is on a phone
// with one, unless it says otherwise.
jest.mock('./modules/device-id', () => ({ getAndroidId: jest.fn(() => 'test-android-id') }));
