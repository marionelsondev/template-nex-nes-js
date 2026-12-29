import { useLayoutEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';
import { HEAD, ROW, type TableLine } from './lines';

/** Lines that are not in the list: the header above it and the foot below. */
export const HEAD_LINE = 'head';
export const FOOT_LINE = 'foot';
/** The column of the checkbox, and the one of the name. */
export const SELECT_COLUMN = 0;
export const NAME_COLUMN = 1;

interface Place {
  line: string;
  column: number;
}

/** Where a line is drawn (`data-line`) and, in it, what each column focuses (`data-column`). */
function target(root: HTMLElement, { line, column }: Place): HTMLElement | null {
  const drawn = [...root.querySelectorAll<HTMLElement>('[data-line]')];
  const cells = drawn
    .find((element) => element.dataset.line === line)
    ?.querySelectorAll<HTMLElement>('[data-column]');
  if (!cells?.length) return null;
  const list = [...cells];
  const exact = list.find((cell) => Number(cell.dataset.column) === column);
  // The cells away from the screen are drawn when the focus arrives.
  if (exact || line.startsWith('row:')) return exact ?? null;
  // A heading or the "add" has fewer columns: the closest one on the left.
  return list.findLast((cell) => Number(cell.dataset.column) <= column) ?? list[0]!;
}

/**
 * The keyboard of a spreadsheet: the table is one stop of the Tab key and the arrows walk through
 * it. The line in focus stays drawn even when it leaves the screen.
 */
export function useGridFocus(
  lines: TableLine[],
  columns: number,
  hasFoot: boolean,
  toggle: (line: string) => void,
  extend: (to: string, from?: string) => void,
  /** Changes the place of a row (Alt and the arrows), and says its new line. Null: it stays. */
  carry?: (line: string, by: 1 | -1) => string | null,
) {
  const root = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<Place | null>(null);
  const waiting = useRef<Place | null>(null);
  /** Going down through a heading does not lose the column. */
  const wanted = useRef(NAME_COLUMN);
  const walking = useRef(false);

  const stops = [
    HEAD_LINE,
    ...lines
      .filter(({ type }) => type === 'heading' || type === 'row' || type === 'draft')
      .map(({ key }) => key),
    ...(hasFoot ? [FOOT_LINE] : []),
  ];
  const first = lines.find(({ type }) => type === 'row')?.key ?? HEAD_LINE;
  /** The only cell the Tab key reaches. */
  const stop =
    active && stops.includes(active.line) ? active : { line: first, column: NAME_COLUMN };

  function reveal(place: Place, element: HTMLElement) {
    const scroller = root.current!;
    const line = lines.find(({ key }) => key === place.line);
    if (line) {
      const foot = scroller.querySelector<HTMLElement>('[data-foot]')?.offsetHeight ?? 0;
      const below = line.top + line.height + HEAD + foot - scroller.clientHeight;
      if (line.top < scroller.scrollTop) scroller.scrollTop = line.top;
      else if (below > scroller.scrollTop) scroller.scrollTop = below;
    }
    if (place.column > NAME_COLUMN) {
      const cell = element.getBoundingClientRect();
      const area = scroller.getBoundingClientRect();
      const pinned = scroller.querySelector('[data-pinned]')?.getBoundingClientRect().right ?? 0;
      if (cell.left < pinned) scroller.scrollLeft -= pinned - cell.left;
      else if (cell.right > area.right)
        scroller.scrollLeft += Math.min(cell.right - area.right, cell.left - pinned);
    }
  }

  function focus(place: Place) {
    const element = root.current && target(root.current, place);
    if (element) {
      waiting.current = null;
      reveal(place, element);
      walking.current = true;
      element.focus({ preventScroll: true });
      walking.current = false;
    } else {
      waiting.current = place;
      setActive(place);
    }
  }
  useLayoutEffect(() => {
    if (waiting.current) focus(waiting.current);
  });

  function onFocus(event: FocusEvent<HTMLElement>) {
    const cell = event.target.closest<HTMLElement>('[data-column]');
    const line = event.target.closest<HTMLElement>('[data-line]')?.dataset.line;
    if (!cell || !line || !event.currentTarget.contains(cell)) return;
    const column = Number(cell.dataset.column);
    if (!walking.current) wanted.current = column;
    if (active?.line !== line || active.column !== column) setActive({ line, column });
  }

  function walk(from: string, steps: number, column: number): string {
    const next = stops[Math.min(Math.max(stops.indexOf(from) + steps, 0), stops.length - 1)]!;
    focus({ line: next, column });
    return next;
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    const element = event.target as HTMLElement;
    const cell = element.closest<HTMLElement>('[data-column]');
    const line = element.closest<HTMLElement>('[data-line]')?.dataset.line;
    // What is typed in an editor, or pressed in a menu that floats over the table, is theirs.
    if (event.defaultPrevented || !cell || !line) return;
    if (!event.currentTarget.contains(cell)) return;
    if (element.matches('textarea, select, input:not([type=checkbox])')) return;
    if (event.altKey) {
      const by = { ArrowUp: -1, ArrowDown: 1 }[event.key] as 1 | -1 | undefined;
      const kept = by && carry?.(line, by);
      if (!kept) return;
      event.preventDefault();
      waiting.current = { line: kept, column: Number(cell.dataset.column) };
      return;
    }

    const column = Number(cell.dataset.column);
    const control = event.ctrlKey || event.metaKey;
    const page = Math.max(Math.floor(((root.current?.clientHeight ?? 0) - HEAD * 2) / ROW), 1);
    const isRow = lines.some(({ key, type }) => key === line && type === 'row');
    /** The first columns are always on the screen: going to them also shows what comes next. */
    const toStart = () => root.current?.scrollTo?.({ left: 0 });
    const across = (to: number) => {
      wanted.current = Math.min(Math.max(to, 0), columns);
      focus({ line, column: wanted.current });
    };
    const down = (steps: number) => {
      const reached = walk(line, steps, wanted.current);
      if (event.shiftKey && isRow) extend(reached, line);
    };
    const edge = (last: boolean) => {
      const rows = lines.filter(({ type }) => type === 'row');
      const place = last ? rows.at(-1) : rows[0];
      wanted.current = last ? columns : SELECT_COLUMN;
      if (!last) toStart();
      if (place) focus({ line: place.key, column: wanted.current });
    };

    // Follows what the cell points to: the record in the name, the company in its column.
    const link = element
      .closest('[role=gridcell]')
      ?.querySelector<HTMLElement>('a[href], [data-open]');

    if (control && event.key === 'Enter' && isRow) link?.click();
    else if (event.key === ' ' && isRow) (event.shiftKey ? extend : toggle)(line);
    else if (event.key === 'ArrowDown') down(1);
    else if (event.key === 'ArrowUp') down(-1);
    else if (event.key === 'PageDown') down(page);
    else if (event.key === 'PageUp') down(-page);
    else if (event.key === 'ArrowRight') across(column + 1);
    else if (event.key === 'ArrowLeft') across(column - 1);
    else if (control && (event.key === 'Home' || event.key === 'End')) edge(event.key === 'End');
    else if (event.key === 'Home') {
      toStart();
      across(SELECT_COLUMN);
    } else if (event.key === 'End') across(columns);
    else return;
    event.preventDefault();
  }

  /** The space selects the row; it does not press the cell as well when it is let go. */
  function onKeyUp(event: KeyboardEvent<HTMLElement>) {
    const element = event.target as HTMLElement;
    if (event.key === ' ' && element.closest('[data-row]') && !element.matches('input[type=text]'))
      event.preventDefault();
  }

  return { root, stop, focus, onFocus, onKeyDown, onKeyUp };
}
