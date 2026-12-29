import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';

/** A row this close to the visible area is asked for, and then the ones up to twice as far. */
const NEAR = 500;
/** The drawn part grows and shrinks in steps, so that most of the scrolling draws nothing. */
const STEP = 5;
/** What scrolls: a column, a page. */
const SCROLLER = '[data-gradual-scroll]';

/** The height each row had when it was last drawn: coming back to a list finds the same place. */
const heights = new WeakMap<object, number>();

interface View {
  from: number;
  to: number;
  /** Drawn although it is far: it has the focus, or something open. */
  held: string | null;
  /** Of a row that was never drawn. */
  height: number;
}

const sameView = (a: View, b: View) =>
  a.from === b.from && a.to === b.to && a.held === b.held && a.height === b.height;

/**
 * Only the rows near the visible area are in the page, and the others are an empty space of their
 * height: thousands of them cost the same as a few. The first `first` ones are drawn before the
 * size of anything is known. `list` goes in the `ul`, and `draw` makes what is inside. Where the
 * browser cannot observe the scroll, everything is drawn.
 */
export function useNearRows<Row extends { id: string }>(
  rows: readonly Row[],
  {
    first,
    height,
    gap = 0,
    keep = null,
  }: {
    first: number;
    /** About how tall a row is, without the `gap` between two of them. */
    height: number;
    gap?: number;
    /** The id of a row that has to be drawn. */
    keep?: string | null;
  },
) {
  const list = useRef<HTMLUListElement>(null);
  const [view, setView] = useState<View>({ from: 0, to: first, held: null, height });
  const all = typeof window !== 'undefined' && typeof IntersectionObserver === 'undefined';
  const complete = all || (view.from === 0 && view.to >= rows.length);

  const measure = useMemo(() => {
    const heightOf = (row: Row, other: number) => (heights.get(row) ?? other) + gap;
    return (element: HTMLUListElement, scroller: HTMLElement) => {
      let index = 0;
      let held: string | null = null;
      let sum = 0;
      let drawn = 0;
      for (const child of element.children as HTMLCollectionOf<HTMLElement>) {
        const skipped = Number(child.dataset.skipped);
        if (skipped) index += skipped;
        else {
          const row = rows[index++];
          const tall = child.offsetHeight;
          if (!row || !tall) continue;
          heights.set(row, tall);
          sum += tall;
          drawn += 1;
          if (child.matches(':focus-within') || child.querySelector('[aria-expanded="true"]'))
            held = row.id;
        }
      }
      const area = scroller.getBoundingClientRect();
      let top = element.getBoundingClientRect().top;
      setView((before) => {
        const usual = drawn ? Math.round(sum / drawn) : before.height;
        let from = -1;
        let to = 0;
        rows.forEach((row, at) => {
          const bottom = top + heightOf(row, usual);
          if (bottom > area.top - NEAR * 2 && top < area.bottom + NEAR * 2) {
            if (from < 0) from = at;
            to = at + 1;
          }
          top = bottom;
        });
        const next = {
          from: Math.floor(Math.max(from, 0) / STEP) * STEP,
          to: Math.ceil(to / STEP) * STEP,
          held,
          height: usual,
        };
        return sameView(before, next) ? before : next;
      });
    };
  }, [rows, gap]);

  useEffect(() => {
    const element = list.current;
    const scroller = element?.closest<HTMLElement>(SCROLLER);
    if (complete || !element || !scroller) return;
    // The observer reports the current position when it starts, so each new part checks again.
    const observer = new IntersectionObserver(
      (entries) => entries.some((entry) => entry.isIntersecting) && measure(element, scroller),
      { root: scroller, rootMargin: `${NEAR}px 0px` },
    );
    for (const space of element.querySelectorAll(':scope > [data-skipped]'))
      observer.observe(space);
    return () => observer.disconnect();
  }, [complete, measure, view]);

  // The empty space never shows, in the first drawing or in a jump (coming back to where the list
  // was, the scrollbar): the rows are there before the browser paints it.
  useLayoutEffect(() => {
    const element = list.current;
    const scroller = element?.closest<HTMLElement>(SCROLLER);
    if (complete || !element || !scroller) return;
    const isOpen = () => {
      const area = scroller.getBoundingClientRect();
      return [...element.querySelectorAll(':scope > [data-skipped]')].some((space) => {
        const { top, bottom } = space.getBoundingClientRect();
        return bottom > area.top && top < area.bottom;
      });
    };
    if (isOpen()) measure(element, scroller);
    const onScroll = () => {
      if (isOpen()) flushSync(() => measure(element, scroller));
    };
    scroller.addEventListener('scroll', onScroll, { passive: true });
    return () => scroller.removeEventListener('scroll', onScroll);
  }, [complete, measure]);

  function draw(one: (row: Row) => ReactNode): ReactNode[] {
    if (all) return rows.map(one);
    const parts: ReactNode[] = [];
    let skipped = 0;
    let space = 0;
    const close = (at: number) => {
      if (skipped)
        parts.push(
          <li
            key={`space-${at}`}
            aria-hidden
            data-skipped={skipped}
            style={{ height: space - gap }}
          />,
        );
      skipped = 0;
      space = 0;
    };
    rows.forEach((row, at) => {
      if ((at >= view.from && at < view.to) || row.id === keep || row.id === view.held) {
        close(at);
        parts.push(one(row));
      } else {
        skipped += 1;
        space += (heights.get(row) ?? view.height) + gap;
      }
    });
    close(rows.length);
    return parts;
  }
  return { list, draw };
}
