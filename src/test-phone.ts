// React's own `act`: importing Testing Library here would register its hooks from
// inside whichever test first reads the scheme.
import { act, useSyncExternalStore } from 'react';

/**
 * The phone's light or dark, under Jest. `jest.setup.js` points React Native's
 * `useColorScheme` here; a test sets it with `setPhoneScheme`, and everything mounted
 * redraws, as it does when the phone switches. Every test starts in light.
 */
let current: 'light' | 'dark' = 'light';
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export function usePhoneScheme(): 'light' | 'dark' {
  return useSyncExternalStore(subscribe, () => current);
}

export async function setPhoneScheme(next: 'light' | 'dark') {
  await act(async () => {
    current = next;
    listeners.forEach((listener) => listener());
  });
}

export function resetPhoneScheme() {
  current = 'light';
}
