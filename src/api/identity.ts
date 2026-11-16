import { getAndroidId } from '../../modules/device-id';

/**
 * The bearer token the API enrols this phone with: the build's app key and the phone's
 * ID, joined. Either missing means no token at all, which an open local server accepts
 * and a closed one refuses, rather than a half-formed credential it would enrol.
 * The key is read when called so a build's inlined value and a test's value both work.
 */
export function apiToken(): string | undefined {
  const key = process.env.EXPO_PUBLIC_APP_KEY;
  const id = getAndroidId();
  if (!key || !id) return undefined;
  return `${key}:${id}`;
}
