import { Platform } from 'react-native';

/**
 * This phone's ANDROID_ID, or null off Android, when the system has none, or when the
 * installed build predates this module: the app then sends no token and the server
 * says it doesn't know the phone, rather than the app failing to start.
 * The native module is looked up lazily so a platform without it never loads it.
 */
export function getAndroidId(): string | null {
  if (Platform.OS !== 'android') return null;
  const { requireOptionalNativeModule } = require('expo-modules-core') as typeof import('expo-modules-core');
  const id = requireOptionalNativeModule<{ getAndroidId(): string | null }>('DeviceId')?.getAndroidId();
  return id || null;
}
