import { useMemo, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { HEAD, type TableLine } from './lines';
import {
  allows,
  insideGroup,
  keyOf,
  placesOf,
  put,
  rowsIn,
  type Placement,
  type RowMoves,
  type RowPlace,
} from './places';
import type { ListGroup, RecordTableProps } from './types';

/** How close to the top or the bottom the table scrolls by itself, and how fast. */
const EDGE = 40;
const SPEED = 10;
export const still: RowMoves = { manual: false, group: false, sub: false };

type RowLine = Extract<TableLine, { type: 'row' }>;
interface Target {
  to: RowPlace;
  position: number;
  /** Where the line that shows it is. */
  top: number;
}

/** Where a row would go if it were let go at this height. */
function targetAt(lines: readonly TableLine[], y: number, moved: RowLine): Target | null {
  const line = lines.findLast(({ top }) => top <= y) ?? lines[0];
  if (!line) return null;
  const to = line.sub ? { group: line.group, sub: line.sub } : insideGroup(line.group, moved);
  const rows = rowsIn(to);
  const others = (until: number) =>
    rows.slice(0, until).filter((row) => row.id !== moved.row.id).length;
  const bottom = line.top + line.height;
  if (line.type === 'heading') return { to, position: 0, top: bottom };
  if (line.type !== 'row') return { to, position: others(rows.length), top: line.top };
  const at = rows.findIndex((row) => row.id === line.row.id);
  return y < line.top + line.height / 2
    ? { to, position: others(at), top: line.top }
    : { to, position: others(at + 1), top: bottom };
}

/** The rows change place, group and subgroup, by the handle or by the keyboard. */
export function useRowOrder(
  groups: ListGroup[],
  moves: RowMoves,
  onMove: RecordTableProps['onMoveRow'],
): {
  /** The groups with what was moved already in its place, until it is saved. */
  ordered: ListGroup[];
  /** The height of the line that shows where the row goes. */
  mark: number | null;
  grab: (
    event: ReactPointerEvent<HTMLElement>,
    root: RefObject<HTMLElement | null>,
    lines: readonly TableLine[],
    key: string,
  ) => void;
  step: (
    lines: readonly TableLine[],
    key: string,
    by: 1 | -1,
  ) => { line: string; place: RowPlace } | null;
} {
  const [waiting, setWaiting] = useState<readonly Placement[]>([]);
  const [mark, setMark] = useState<number | null>(null);
  const ordered = useMemo(() => waiting.reduce(put, groups), [groups, waiting]);

  function send(line: RowLine, to: RowPlace, position: number) {
    if (!onMove || !allows(moves, line, to)) return;
    if (keyOf(line) === keyOf(to)) {
      const now = placesOf(ordered).find((place) => keyOf(place) === keyOf(to));
      if (now && rowsIn(now).findIndex(({ id }) => id === line.row.id) === position) return;
    }
    const placement: Placement = { id: line.row.id, to, position };
    setWaiting((all) => [...all, placement]);
    // What went wrong is told by the screen; here the row goes back.
    void onMove(line.row, to, position)
      .catch(() => undefined)
      .finally(() => setWaiting((all) => all.filter((item) => item !== placement)));
  }

  function grab(
    event: ReactPointerEvent<HTMLElement>,
    root: RefObject<HTMLElement | null>,
    lines: readonly TableLine[],
    key: string,
  ) {
    const table = root.current;
    const line = lines.find((item) => item.key === key);
    if (!table || line?.type !== 'row' || event.button !== 0) return;
    event.preventDefault();
    let y = event.clientY;
    let frame = 0;
    let target: Target | null = null;
    const follow = () => {
      const area = table.getBoundingClientRect();
      if (y > area.bottom - EDGE) table.scrollTop += SPEED;
      else if (y < area.top + HEAD + EDGE) table.scrollTop -= SPEED;
      target = targetAt(lines, y - area.top + table.scrollTop - HEAD, line);
      if (target && !allows(moves, line, target.to)) target = null;
      setMark(target?.top ?? null);
      frame = requestAnimationFrame(follow);
    };
    const stop = new AbortController();
    const { signal } = stop;
    const end = (keep: boolean) => {
      cancelAnimationFrame(frame);
      stop.abort();
      setMark(null);
      if (keep && target) send(line, target.to, target.position);
    };
    window.addEventListener('pointermove', (next) => (y = next.clientY), { signal });
    window.addEventListener('pointerup', () => end(true), { signal });
    window.addEventListener('pointercancel', () => end(false), { signal });
    window.addEventListener('keydown', (next) => next.key === 'Escape' && end(false), { signal });
    follow();
  }

  /**
   * One place up or down and, at the end of a group, to the next one. It answers the line that will
   * have the row, for the focus.
   */
  function step(lines: readonly TableLine[], key: string, by: 1 | -1) {
    const line = lines.find((item) => item.key === key);
    if (line?.type !== 'row' || !onMove) return null;
    const places = ordered.flatMap((group) => {
      const inside = placesOf([group]);
      // A group with nothing in it still receives.
      return inside.length ? inside : [insideGroup(group, line)];
    });
    const here = places.findIndex((place) => keyOf(place) === keyOf(line));
    const rows = here < 0 ? [] : rowsIn(places[here]!);
    const position = rows.findIndex(({ id }) => id === line.row.id) + by;
    if (moves.manual && position >= 0 && position < rows.length) {
      send(line, places[here]!, position);
      return { line: key, place: places[here]! };
    }
    const beyond = by > 0 ? places.slice(here + 1) : places.slice(0, Math.max(here, 0)).reverse();
    const next = beyond.find((place) => allows(moves, line, place));
    if (!next) return null;
    send(line, next, by > 0 ? 0 : rowsIn(next).length);
    return { line: `row:${keyOf(next)}:${line.row.id}`, place: next };
  }

  return { ordered, mark, grab, step };
}
