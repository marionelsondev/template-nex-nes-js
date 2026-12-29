import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { TableCard, TableLine } from './lines';
import { keyOf, rowsIn, type RowPlace } from './places';
import type { RecordTableProps } from './types';

/** The visible part moves in steps, so that most of the scrolling draws nothing. */
const STEP = 160;
/** What is drawn beyond the screen, for the rows to be there before the scrolling arrives. */
const AROUND = 320;
/** The same for the columns. */
const SIDE = 200;
/** Used until the size is known: the server, and the first drawing. */
const SIZE = { height: 900, width: 1600 };
/** How far before the end of a group the next rows are asked for. */
const AHEAD = 1000;

/**
 * Only the lines on the screen, and a little around them, are in the page: a list with thousands of
 * rows costs the same as a short one.
 */
export function useVisibleLines(
  scroller: RefObject<HTMLElement | null>,
  lines: TableLine[],
  cards: TableCard[],
  /** Drawn wherever it is: it has the focus, or something being typed. */
  keep: string,
  onMore: RecordTableProps['onMore'],
) {
  const [view, setView] = useState({ from: 0, left: 0, ...SIZE });
  const measure = (element: HTMLElement) => {
    setView((before) => {
      const from = Math.floor(element.scrollTop / STEP) * STEP;
      const left = Math.floor(element.scrollLeft / SIDE) * SIDE;
      const height = element.clientHeight || SIZE.height;
      const width = element.clientWidth || SIZE.width;
      return before.from === from &&
        before.left === left &&
        before.height === height &&
        before.width === width
        ? before
        : { from, left, height, width };
    });
  };
  useLayoutEffect(() => {
    const element = scroller.current!;
    const observer = new ResizeObserver(() => measure(element));
    observer.observe(element);
    return () => observer.disconnect();
  }, [scroller]);

  const asked = useRef(new Map<string, number>());
  useEffect(() => {
    const near = new Map<string, RowPlace>();
    for (const { type, top, height, group, sub } of lines)
      if (type === 'pending' && top < view.from + view.height + AHEAD && top + height > view.from)
        near.set(keyOf({ group, sub }), { group, sub });
    for (const [id, place] of near) {
      const read = rowsIn(place).length;
      if (asked.current.get(id) === read) continue;
      asked.current.set(id, read);
      // It failed: scrolling again asks again.
      onMore?.(place.group.id, place.sub?.id).catch(() => asked.current.delete(id));
    }
  }, [lines, view, onMore]);

  const isNear = ({ top, height }: { top: number; height: number }) =>
    top + height > view.from - AROUND && top < view.from + view.height + STEP + AROUND;
  const visible = lines.filter(
    (line) => isNear(line) || line.key === keep || line.type === 'draft',
  );
  const behind = cards.filter(isNear);
  /** The same for the columns: from and to where they are drawn. */
  const across = [view.left - SIDE, view.left + view.width + SIDE * 2] as const;
  return { visible, behind, across, measure };
}
