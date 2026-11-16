import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';

import { ApiError } from './client';

/** The server answered, and what it said is that this phone is not let in. */
export const isRefused = (e: unknown) => e instanceof ApiError && e.status === 401;

/** The one wording for a refused phone; "Can't reach the server" stays for no answer at all. */
export const REFUSED_TITLE = "The server doesn't know this phone";
export const REFUSED_BODY =
  "It answered, but this phone isn't the one it lets in: a new phone, a reset, or a different build. On the server, list the phones with sudo wctl token -list, revoke the old one with sudo wctl token -revoke <name>, then try again.";
/** For a screen with one line to say it in. */
export const REFUSED_LINE = "The server doesn't know this phone.";

type Store = { get: () => boolean; subscribe: (fn: () => void) => () => void };

const stores = new WeakMap<QueryClient, Store>();

/**
 * Whether the phone is refused, as the client's reads and sends last left it: a 401
 * marks it, any later success clears it, and no answer or a server error leaves it as
 * it was. Watching starts when the store is first asked for and lasts as long as the client.
 */
export function refusedStore(qc: QueryClient): Store {
  const found = stores.get(qc);
  if (found) return found;
  let refused = false;
  const listeners = new Set<() => void>();
  const set = (next: boolean) => {
    if (next === refused) return;
    refused = next;
    listeners.forEach((fn) => fn());
  };
  const watch = (action: { type: string; error?: unknown }) => {
    if (action.type === 'success') set(false);
    else if (action.type === 'error') {
      if (isRefused(action.error)) set(true);
    }
  };
  qc.getQueryCache().subscribe((e) => {
    if (e.type === 'updated') watch(e.action);
  });
  qc.getMutationCache().subscribe((e) => {
    if (e.type === 'updated') watch(e.action);
  });
  const store: Store = {
    get: () => refused,
    subscribe: (fn) => {
      listeners.add(fn);
      return () => void listeners.delete(fn);
    },
  };
  stores.set(qc, store);
  return store;
}

/** True while the server is answering with a refusal of this phone. */
export function usePhoneRefused(): boolean {
  const store = refusedStore(useQueryClient());
  return useSyncExternalStore(store.subscribe, store.get);
}
