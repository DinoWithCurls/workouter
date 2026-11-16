import { Platform } from 'react-native';

/**
 * This phone's ANDROID_ID, or null off Android or when the system has none.
 * The native module is required lazily so a platform without it never loads it.
 */
export function getAndroidId(): string | null {
  if (Platform.OS !== 'android') return null;
  const { requireNativeModule } = require('expo-modules-core') as typeof import('expo-modules-core');
  const id = requireNativeModule<{ getAndroidId(): string | null }>('DeviceId').getAndroidId();
  return id || null;
}
