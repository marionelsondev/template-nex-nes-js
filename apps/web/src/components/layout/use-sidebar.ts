'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { COLLAPSED, compactQuery, SIDEBAR_KEY } from '@/lib/sidebar';

const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

function read(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_KEY) === COLLAPSED;
  } catch {
    // Browser without local storage: the menu is open.
    return false;
  }
}

/** Display preference of the side menu (open, or collapsed in icons), kept in the browser. */
export function useSidebarCollapsed(): [collapsed: boolean, toggle: () => void] {
  const collapsed = useSyncExternalStore(subscribe, read, () => false);

  const toggle = useCallback(() => {
    try {
      window.localStorage.setItem(SIDEBAR_KEY, read() ? 'expanded' : COLLAPSED);
    } catch {
      return;
    }
    for (const listener of listeners) listener();
  }, []);

  return [collapsed, toggle];
}

function subscribeCompact(listener: () => void) {
  const query = window.matchMedia?.(compactQuery);
  query?.addEventListener?.('change', listener);
  return () => query?.removeEventListener?.('change', listener);
}

/** A narrow window: the menu is the rail of icons, and opens over the page. */
export const useCompact = () =>
  useSyncExternalStore(
    subscribeCompact,
    () => window.matchMedia?.(compactQuery).matches ?? false,
    () => false,
  );

const never = () => () => {};

/** False only in the HTML of the server, which knows neither of the two above. */
export const useSidebarReady = () =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
