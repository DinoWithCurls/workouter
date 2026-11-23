import { getAndroidId } from '../../../modules/device-id';
import { apiToken } from '../identity';

const idOf = getAndroidId as jest.Mock;
const saved = process.env.EXPO_PUBLIC_APP_KEY;

afterEach(() => {
  if (saved === undefined) delete process.env.EXPO_PUBLIC_APP_KEY;
  else process.env.EXPO_PUBLIC_APP_KEY = saved;
  idOf.mockReturnValue('test-android-id');
});

it('joins the build key and the phone ID', () => {
  process.env.EXPO_PUBLIC_APP_KEY = 'k1';
  idOf.mockReturnValue('abc123');
  expect(apiToken()).toBe('k1:abc123');
});

it('has no token without a key', () => {
  delete process.env.EXPO_PUBLIC_APP_KEY;
  expect(apiToken()).toBeUndefined();
  process.env.EXPO_PUBLIC_APP_KEY = '';
  expect(apiToken()).toBeUndefined();
});

it('has no token without a phone ID', () => {
  process.env.EXPO_PUBLIC_APP_KEY = 'k1';
  idOf.mockReturnValue(null);
  expect(apiToken()).toBeUndefined();
  idOf.mockReturnValue('');
  expect(apiToken()).toBeUndefined();
});
