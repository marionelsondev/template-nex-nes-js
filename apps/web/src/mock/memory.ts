import { useSyncExternalStore } from 'react';

/**
 * What a screen shows and changes, kept while the page is open. A real product reads and saves it
 * in the API, with TanStack Query.
 */
export interface Memory<T> {
  use: () => T;
  set: (change: (now: T) => T) => void;
}

export function memory<T>(start: T): Memory<T> {
  let now = start;
  const listeners = new Set<() => void>();
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  return {
    use: () =>
      useSyncExternalStore(
        subscribe,
        () => now,
        () => start,
      ),
    set(change) {
      now = change(now);
      for (const listener of listeners) listener();
    },
  };
}
