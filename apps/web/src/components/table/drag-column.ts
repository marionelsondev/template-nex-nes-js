import type { PointerEvent as ReactPointerEvent } from 'react';
import type { TableActions } from './types';

/** Less than this, in px, is still a click. */
const CLICK = 6;
/** How close to the side of the table it scrolls by itself, and how fast. */
const SIDE = 40;
const SPEED = 12;

/**
 * The columns change places while the header is dragged. A column gives its place only when the one
 * dragged fits where the pointer is: with different widths they would keep swapping. The name stays
 * first. Written by hand: @dnd-kit takes the change of place out of the distance it reports.
 */
export function dragColumn(
  event: ReactPointerEvent<HTMLElement>,
  key: string,
  { drag, drop }: Pick<TableActions, 'drag' | 'drop'>,
) {
  const cell = event.currentTarget;
  const table = cell.closest<HTMLElement>('[role=grid]');
  // On a touch screen the same movement scrolls the table: there the menu moves the column.
  if (!table || event.button !== 0 || event.pointerType === 'touch' || event.defaultPrevented)
    return;
  // A press in the menu of the column, which floats over the table.
  if (!cell.contains(event.target as Node)) return;
  const start = event.clientX;
  let x = start;
  let frame = 0;
  let moving = false;

  function place() {
    const area = table!.getBoundingClientRect();
    if (x > area.right - SIDE) table!.scrollLeft += SPEED;
    else if (x < area.left + SIDE) table!.scrollLeft -= SPEED;

    const cells = [...table!.querySelectorAll<HTMLElement>('[data-column-header]')];
    const boxes = cells.map((one) => one.getBoundingClientRect());
    const from = cells.indexOf(cell);
    const width = boxes[from]?.width ?? 0;
    const to = boxes.findIndex((box, index) => {
      if (index === 0 || index === from) return false;
      const room = Math.min(width, box.width);
      return index < from
        ? x >= box.left && x < box.left + room
        : x <= box.right && x > box.right - room;
    });
    if (to > 0) drag(key, to);
    frame = requestAnimationFrame(place);
  }
  function move(next: PointerEvent) {
    x = next.clientX;
    if (moving || Math.abs(x - start) < CLICK) return;
    moving = true;
    cell.toggleAttribute('data-dragged', true);
    place();
  }
  function end(keep: boolean) {
    cancelAnimationFrame(frame);
    stop.abort();
    cell.removeAttribute('data-dragged');
    if (!moving) return;
    drop(keep);
    // Letting go over a header is not a click on it.
    const ignore = (click: Event) => click.stopPropagation();
    window.addEventListener('click', ignore, { capture: true, once: true });
    setTimeout(() => window.removeEventListener('click', ignore, { capture: true }));
  }
  const stop = new AbortController();
  const { signal } = stop;
  window.addEventListener('pointermove', move, { signal });
  window.addEventListener('pointerup', () => end(true), { signal });
  window.addEventListener('pointercancel', () => end(false), { signal });
  window.addEventListener('keydown', ({ key: pressed }) => pressed === 'Escape' && end(false), {
    signal,
  });
}
