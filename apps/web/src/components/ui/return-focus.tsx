import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { focusPage, focusQuietly, placeOf, successorOf, type FocusPlace } from '@/lib/focus-place';

/** Of the last window that opened. */
let latest: FocusPlace[] = [];

/**
 * What the focus was on. Inside a menu, a popover or another window, which may leave before this
 * one, also what opened it.
 */
function openers(): FocusPlace[] {
  const { activeElement } = document;
  if (!(activeElement instanceof HTMLElement) || activeElement === document.body) return [];
  const places = [placeOf(activeElement)];
  const over = activeElement.closest('[role=menu], [data-slot=popover-content]');
  const trigger =
    over &&
    (document.getElementById(over.getAttribute('aria-labelledby') ?? '') ??
      document.querySelector(`[aria-controls="${CSS.escape(over.id)}"]`));
  if (trigger instanceof HTMLElement) places.push(placeOf(trigger));
  return places.some(({ element }) => element.closest('[role=dialog], [role=alertdialog]'))
    ? [...places, ...latest]
    : places;
}

/** Goes inside the window: it is drawn when the window opens, before the focus moves into it. */
export function KeepOpener({ keep }: { keep: (openers: FocusPlace[]) => void }) {
  const [places] = useState(openers);
  useLayoutEffect(() => {
    latest = places;
    keep(places);
  }, [keep, places]);
  return null;
}

/**
 * Whatever way a window closes, the focus goes back to who had it or, if that left meanwhile, to
 * its neighbor.
 */
export function useReturnFocus(onCloseAutoFocus?: (event: Event) => void) {
  const opened = useRef<FocusPlace[]>([]);
  const keep = useCallback((places: FocusPlace[]) => {
    opened.current = places;
  }, []);
  return {
    keep,
    onCloseAutoFocus(event: Event) {
      onCloseAutoFocus?.(event);
      if (event.defaultPrevented) return;
      event.preventDefault();
      for (const place of opened.current) {
        const next = successorOf(place);
        if (next) return focusQuietly(next);
      }
      focusPage();
    },
  };
}
