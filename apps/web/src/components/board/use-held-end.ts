import { useEffect, useState, type RefObject } from 'react';

/** What a person does to scroll. A scroll of the page itself is none of these. */
const HANDS = ['wheel', 'touchmove', 'pointerdown'] as const;

/**
 * While a card is being written at the end of a place, and after it exists, that end stays in
 * sight: the cards above change height as they are drawn. It lasts until the person scrolls.
 */
export function useHeldEnd(creating: boolean, list: RefObject<HTMLUListElement | null>): boolean {
  const [before, setBefore] = useState(creating);
  const [held, setHeld] = useState(creating);
  if (creating !== before) {
    setBefore(creating);
    if (creating) setHeld(true);
  }
  useEffect(() => {
    const cards = list.current;
    const scroller = cards?.closest<HTMLElement>('[data-gradual-scroll]');
    if (!held || !cards || !scroller) return;
    const show = () =>
      (
        cards.parentElement?.querySelector('[data-draft]') ?? cards.lastElementChild
      )?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const observer = new ResizeObserver(show);
    observer.observe(cards);
    const release = () => setHeld(false);
    for (const name of HANDS) scroller.addEventListener(name, release, { passive: true });
    return () => {
      observer.disconnect();
      for (const name of HANDS) scroller.removeEventListener(name, release);
    };
  }, [held, list]);
  return held;
}
