'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';
import { haptic } from '@/lib/haptics';
import type { DragColumn, DragGroup, Placement } from './arrange';

/** The mouse has to walk this much, or the finger to stay still this long, to be a drag. */
const MOUSE_DISTANCE = 6;
const TOUCH_DISTANCE = 8;
const TOUCH_DELAY = 250;
/** How close to an edge the board or a column starts to scroll by itself, and how fast. */
const EDGE = 72;
const SPEED = 18;

type Column = DragColumn<DragGroup, { id: string }>;

export interface Drag extends Placement {
  by: 'pointer' | 'keyboard';
}

/** Pixels to scroll in this frame: faster the closer to the edge. */
function edgePull(point: number, start: number, end: number): number {
  if (point < start + EDGE) return -SPEED * Math.min(1, (start + EDGE - point) / EDGE);
  if (point > end - EDGE) return SPEED * Math.min(1, (point - end + EDGE) / EDGE);
  return 0;
}

const keepFromClicking = (event: Event) => {
  if (event.cancelable) event.preventDefault();
};

/** A picture of the card that follows the pointer, outside React: it moves at every frame. */
function raise(card: HTMLElement) {
  const box = card.getBoundingClientRect();
  const ghost = card.cloneNode(true) as HTMLElement;
  for (const element of [ghost, ...ghost.querySelectorAll('*')])
    for (const name of ['id', 'data-testid', 'data-record-id']) element.removeAttribute(name);
  ghost.inert = true;
  ghost.setAttribute('aria-hidden', 'true');
  ghost.dataset.raised = '';
  ghost.style.width = `${box.width}px`;
  document.body.append(ghost);
  return { ghost, box };
}

/**
 * Dragging a card with the mouse, the finger (after holding) or the keyboard. The card itself goes
 * to the place it would take and the others make room. Only the change of place reaches React, so
 * a drag draws again two columns, never the whole board.
 */
export function useBoardDrag({
  board,
  columns,
  manual,
  stacked = false,
  across = 0,
  canEnter,
  onDrop,
  onHold,
}: {
  board: RefObject<HTMLElement | null>;
  /** As they came, plus what is being saved. */
  columns: readonly Column[];
  manual: boolean;
  /** One group below the other, in a `board` that scrolls up and down. */
  stacked?: boolean;
  /** Cut by lanes: how many of the `columns` each one has. The `board` scrolls to all sides. */
  across?: number;
  /** Whether this record can go to another place. Left out: to all of them. */
  canEnter?: ((id: string, from: string, to: string) => boolean) | undefined;
  onDrop: (drag: Drag) => void;
  /** The finger held a card and let go of it without taking it anywhere. */
  onHold?: ((id: string) => void) | undefined;
}) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const latest = useRef({ columns, manual, canEnter, onDrop, onHold });
  useLayoutEffect(() => {
    latest.current = { columns, manual, canEnter, onDrop, onHold };
  });
  /** The board is what scrolls up and down, not each column. */
  const whole = stacked || across > 0;
  const current = useRef<Drag | null>(null);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);

  const show = useCallback((next: Drag | null) => {
    const before = current.current;
    if (before && next && before.to === next.to && before.position === next.position) return;
    current.current = next;
    setDrag(next);
  }, []);

  /** Null when the card is nowhere on the board. */
  const origin = useCallback((id: string): Placement | null => {
    for (const { group, rows } of latest.current.columns) {
      const position = rows.findIndex((row) => row.id === id);
      if (position >= 0) return { id, from: group.id, to: group.id, position };
    }
    return null;
  }, []);

  const enters = useCallback((id: string, from: string, { group }: Column) => {
    const { canEnter, manual } = latest.current;
    if (group.id === from) return manual;
    return !group.closed && canEnter?.(id, from, group.id) !== false;
  }, []);

  const finish = useCallback(
    (drop: boolean) => {
      stop.current?.();
      stop.current = null;
      const last = current.current;
      show(null);
      if (!last || !drop) return;
      const start = origin(last.id);
      if (start && (start.to !== last.to || start.position !== last.position))
        latest.current.onDrop(last);
    },
    [origin, show],
  );

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>, id: string) => {
      const card = event.currentTarget;
      const target = event.target;
      if (
        event.button !== 0 ||
        !(target instanceof Element) ||
        !card.contains(target) ||
        target.closest('input, textarea, select, [contenteditable]')
      )
        return;
      finish(false);
      const touch = event.pointerType === 'touch';
      const from = { x: event.clientX, y: event.clientY };
      const point = { ...from };
      const seen = { x: NaN, y: NaN };
      let raised: ReturnType<typeof raise> | null = null;
      let frame = 0;
      let still = true;
      /** What floats over the top of the list. */
      let covered = 0;

      const aim = (under = document.elementFromPoint(point.x, point.y)) => {
        const start = origin(id);
        const frameOf = board.current;
        if (!start || !frameOf) return;
        // Between two columns the card stays where it was; outside the board it goes back.
        const column = under?.closest<HTMLElement>('[data-board-group]');
        if (!column || !frameOf.contains(column)) {
          if (!under || !frameOf.contains(under)) show({ ...start, by: 'pointer' });
          return;
        }
        const to = column.dataset.boardGroup!;
        const target = latest.current.columns.find(({ group }) => group.id === to);
        if (!target || target.group.closed || !enters(id, start.from, target)) {
          if (to === start.from) show({ ...start, by: 'pointer' });
          return;
        }
        // Only the ones near the screen are in the page: their places are the ones in `rows`.
        const others = target.rows.filter((row) => row.id !== id);
        let position = 0;
        for (const other of column.querySelectorAll<HTMLElement>('[data-record-id]')) {
          if (other.dataset.recordId === id) continue;
          const box = other.getBoundingClientRect();
          position = others.findIndex((row) => row.id === other.dataset.recordId);
          if (box.top + box.height / 2 > point.y) break;
          position += 1;
        }
        show({ ...start, to, position, by: 'pointer' });
      };

      const follow = () => {
        if (!raised || !board.current) return;
        frame = requestAnimationFrame(follow);
        const area = board.current.getBoundingClientRect();
        const under = document.elementFromPoint(point.x, point.y);
        const list = whole ? board.current : under?.closest('[data-gradual-scroll]');
        const inside = list?.getBoundingClientRect();
        const x = stacked ? 0 : edgePull(point.x, area.left, area.right);
        const y = inside ? edgePull(point.y, inside.top + covered, inside.bottom) : 0;
        // At rest there is nothing new to find.
        if (!x && !y && point.x === seen.x && point.y === seen.y) return;
        seen.x = point.x;
        seen.y = point.y;
        aim(under);
        // Everything was read before: writing now does not measure the screen twice.
        const { ghost, box } = raised;
        ghost.style.transform = `translate(${box.left + point.x - from.x}px, ${box.top + point.y - from.y}px)`;
        if (x) board.current.scrollLeft += x;
        if (y && list) list.scrollTop += y;
      };

      const begin = () => {
        if (!origin(id)) return;
        raised = raise(card);
        const scroller = whole ? board.current : card.closest('[data-gradual-scroll]');
        if (scroller) covered = parseFloat(getComputedStyle(scroller).scrollPaddingTop) || 0;
        // The mouse belongs to the picture: its cursor, and nothing below lights up on the way. A rule
        // for the whole page would make the browser style every card again.
        if (!touch) raised.ghost.setPointerCapture?.(event.pointerId);
        if (touch) haptic();
        follow();
      };
      const hold = touch ? setTimeout(begin, TOUCH_DELAY) : undefined;

      const onMove = (move: PointerEvent) => {
        if (move.pointerId !== event.pointerId) return;
        point.x = move.clientX;
        point.y = move.clientY;
        const distance = Math.hypot(point.x - from.x, point.y - from.y);
        if (distance > TOUCH_DISTANCE) still = false;
        if (raised) return;
        // The finger that moves before the time is scrolling.
        if (touch && distance > TOUCH_DISTANCE) finish(false);
        else if (!touch && distance > MOUSE_DISTANCE) begin();
      };
      const onUp = (up: PointerEvent) => {
        if (up.pointerId !== event.pointerId) return;
        const held = touch && raised && still;
        if (raised) {
          point.x = up.clientX;
          point.y = up.clientY;
          aim();
          // The click that comes with the release is not a click on what is under the pointer.
          const swallow = (click: MouseEvent) => {
            click.preventDefault();
            click.stopPropagation();
          };
          // Of a finger it comes later, and only if the end of the touch lets it.
          if (touch) target.addEventListener('touchend', keepFromClicking, { once: true });
          window.addEventListener('click', swallow, { capture: true });
          setTimeout(() => window.removeEventListener('click', swallow, { capture: true }));
        }
        finish(true);
        if (held) latest.current.onHold?.(id);
      };
      const onCancel = () => finish(false);
      const onKey = (key: KeyboardEvent) => {
        if (!raised || key.key !== 'Escape') return;
        key.preventDefault();
        key.stopPropagation();
        finish(false);
      };
      const onTouchMove = (move: Event) => {
        if (!raised) return;
        if (move.cancelable) move.preventDefault();
        // Nor does the line slide, or the screen come down to be read again.
        move.stopPropagation();
      };
      const onMenu = (menu: Event) => {
        if (touch) menu.preventDefault();
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
      window.addEventListener('blur', onCancel);
      window.addEventListener('keydown', onKey, { capture: true });
      window.addEventListener('contextmenu', onMenu);
      // On the element that was touched: the card changes column and its events go with it.
      target.addEventListener('touchmove', onTouchMove, { passive: false });
      stop.current = () => {
        clearTimeout(hold);
        cancelAnimationFrame(frame);
        raised?.ghost.remove();
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onCancel);
        window.removeEventListener('blur', onCancel);
        window.removeEventListener('keydown', onKey, { capture: true });
        window.removeEventListener('contextmenu', onMenu);
        target.removeEventListener('touchmove', onTouchMove);
      };
    },
    [board, enters, finish, origin, show, stacked, whole],
  );

  const onHandleKeyDown = useCallback(
    (event: ReactKeyboardEvent, id: string) => {
      if (event.key !== ' ' && event.key !== 'Enter') return;
      event.preventDefault();
      const start = origin(id);
      if (!start || current.current) return;
      show({ ...start, by: 'keyboard' });

      const onKey = (key: KeyboardEvent) => {
        const now = current.current;
        if (!now) return;
        key.preventDefault();
        key.stopPropagation();
        if (key.key === 'Escape') finish(false);
        else if ((key.key === ' ' || key.key === 'Enter') && !key.repeat) finish(true);
        const { columns } = latest.current;
        const at = columns.findIndex((column) => column.group.id === now.to);
        const here = columns[at];
        const sideways = stacked ? undefined : { ArrowLeft: -1, ArrowRight: 1 }[key.key];
        const upright = { ArrowUp: -1, ArrowDown: 1 }[key.key];
        if (!here || (!sideways && !upright)) return;
        const others = (column: Column) => column.rows.filter((row) => row.id !== id).length;
        /** The next place the card can go to, without leaving its lane when it walks to the side. */
        const seek = (step: number) => {
          for (let next = at + step; next >= 0 && next < columns.length; next += step) {
            const column = columns[next]!;
            if (sideways && across && Math.floor(next / across) !== Math.floor(at / across)) break;
            if (column.group.id === now.from || enters(id, now.from, column)) return column;
          }
          return undefined;
        };
        const goTo = (column: Column | undefined, position: number) => {
          if (!column) return;
          // Without an order by hand, back home it is in the place it had.
          if (column.group.id === now.from && !enters(id, now.from, column))
            show({ ...start, by: 'keyboard' });
          else show({ ...now, to: column.group.id, position });
        };
        if (sideways) {
          const next = seek(sideways);
          goTo(next, next ? Math.min(others(next), now.position) : 0);
          return;
        }
        const position = now.position + upright!;
        const stays = !here.group.closed && enters(id, now.from, here);
        if (stays && position >= 0 && position <= others(here)) return show({ ...now, position });
        if (!whole) return;
        const next = seek(upright! * (across || 1));
        goTo(next, next && upright! < 0 ? others(next) : 0);
      };
      const onPointer = () => finish(false);
      window.addEventListener('keydown', onKey, { capture: true });
      window.addEventListener('pointerdown', onPointer, { capture: true });
      stop.current = () => {
        window.removeEventListener('keydown', onKey, { capture: true });
        window.removeEventListener('pointerdown', onPointer, { capture: true });
      };
    },
    [across, enters, finish, origin, show, stacked, whole],
  );

  return { drag, onPointerDown, onHandleKeyDown };
}
