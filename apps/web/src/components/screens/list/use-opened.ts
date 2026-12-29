import { useSearchParams } from 'next/navigation';
import { useCallback, type MouseEvent } from 'react';

const PARAM = 'open';

/** The record that is open is in the address (`?open=p1`): a link and the search get to it. */
export function useOpened() {
  const id = useSearchParams().get(PARAM);
  const open = useCallback((next: string | null) => {
    const address = new URL(window.location.href);
    if (next === null) address.searchParams.delete(PARAM);
    else address.searchParams.set(PARAM, next);
    // It is the same screen: nothing is asked of the server.
    window.history.replaceState(null, '', address);
  }, []);
  /** Goes around what holds links to records of this same screen, in the capture of the click. */
  const openLinked = useCallback(
    (event: MouseEvent) => {
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element).closest('a');
      if (!link || link.pathname !== window.location.pathname) return;
      const linked = new URL(link.href).searchParams.get(PARAM);
      if (!linked) return;
      event.preventDefault();
      open(linked);
    },
    [open],
  );
  return { id, open, openLinked };
}
