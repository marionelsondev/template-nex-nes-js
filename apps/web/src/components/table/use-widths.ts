import type { CSSProperties, PointerEvent, RefObject } from 'react';
import { coarsePointer } from '@/lib/coarse-pointer';

const STANDARD = 200;
const SMALLEST = 40;
const LARGEST = 2000;

/**
 * The column of the checkbox, and what the handle beside it takes in a table with groups. A finger
 * needs the handle always beside it.
 */
const selectWidth = (touch: boolean) => (touch ? 64 : 36);
const handleWidth = (touch: boolean) => (touch ? 0 : 24);
/** What a table with groups leaves on the left: the margin of the group and its border. */
const GUTTER = 20;

const least = (column: number) => (column === 1 ? STANDARD : SMALLEST);
/** Columns are known by their key: the same field may be there twice. */
type Keys = readonly { key: string }[];
const widthOf = (key: string, column: number, widths: Record<string, number>) =>
  Math.max(widths[key] ?? STANDARD, least(column));

/** The first and the last column between two points of the table. The name is always there. */
export function columnsBetween(
  columns: Keys,
  widths: Record<string, number>,
  from: number,
  to: number,
): [number, number] {
  // More columns than the ones on the screen are drawn: the few pixels of a finger do not matter.
  let left = selectWidth(false);
  let first = columns.length;
  let last = 1;
  columns.forEach(({ key }, index) => {
    const right = left + widthOf(key, index + 1, widths);
    if (right > from) first = Math.min(first, index + 1);
    if (left < to) last = index + 1;
    left = right;
  });
  return [first, last];
}

/** From the start of the table to a column, which ends at `right`. */
export function columnEdges(columns: Keys, widths: Record<string, number>, column: number) {
  let left = selectWidth(coarsePointer());
  for (const [index, { key }] of columns.entries()) {
    const right = left + widthOf(key, index + 1, widths);
    if (index + 1 === column) return { left, right };
    left = right;
  }
  return { left, right: left };
}

export const columnWidth = (column: number) => `var(--column-${column})`;

/**
 * The widths are variables of the table: dragging an edge changes one variable, without drawing any
 * row again.
 */
export function widthVariables(
  columns: Keys,
  widths: Record<string, number>,
  grouped: boolean,
  touch: boolean,
): CSSProperties {
  const gutter = grouped ? GUTTER : 0;
  const select = selectWidth(touch) + (grouped ? handleWidth(touch) : 0);
  return {
    ...Object.fromEntries(
      columns.map(({ key }, index) => [
        `--column-${index + 1}`,
        `${widthOf(key, index + 1, widths)}px`,
      ]),
    ),
    '--gutter': `${gutter}px`,
    '--select': `${select}px`,
    '--pinned': `${gutter + select}px`,
    '--total': `calc(var(--pinned) + ${columns.map((_, index) => columnWidth(index + 1)).join(' + ')})`,
  } as CSSProperties;
}

const set = (root: HTMLElement, column: number, value: string) =>
  root.style.setProperty(`--column-${column}`, value);

/** Follows the pointer from the edge of the header until it is let go. */
export function dragWidth(
  root: RefObject<HTMLElement | null>,
  event: PointerEvent<HTMLElement>,
  column: number,
  done: (width: number) => void,
) {
  const table = root.current;
  const cell = event.currentTarget.closest<HTMLElement>('[data-column-header]');
  if (!table || !cell || event.button !== 0) return;
  event.preventDefault();
  const edge = event.currentTarget;
  const start = event.clientX - cell.getBoundingClientRect().width;
  let width: number | null = null;
  edge.setPointerCapture(event.pointerId);
  edge.onpointermove = (move) => {
    width = Math.round(Math.min(Math.max(move.clientX - start, least(column)), LARGEST));
    set(table, column, `${width}px`);
  };
  edge.onpointerup = edge.onpointercancel = () => {
    edge.onpointermove = edge.onpointerup = edge.onpointercancel = null;
    if (width !== null) done(width);
  };
}
