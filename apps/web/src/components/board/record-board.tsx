'use client';

import {
  useCallback,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { useStable } from '@/lib/use-stable';
import { cn } from '@/lib/utils';
import { canChange } from '../fields';
import { problemOf } from '../fields/problem';
import { allows, rowsIn } from '../table/places';
import { arrange, cellsOf, changed, inPlace, type BoardCell, type Placement } from './arrange';
import { BoardColumn } from './board-column';
import { BoardLanes } from './board-lanes';
import { DragVoice } from './drag-voice';
import { placeName } from './place-name';
import type { RowPlace } from '../table';
import type { RecordBoardProps } from './types';
import './board.css';
import { useBoardDrag, type Drag } from './use-board-drag';

const cardOf = (board: HTMLElement | null, id: string) =>
  board?.querySelector<HTMLElement>(`[data-record-id="${CSS.escape(id)}"]`);
const nothing: ReadonlySet<string> = new Set();

/**
 * Records in columns, separated by a field: the options of a choice, or any other of its fields.
 * Another field may cut the columns in lanes. It only shows: counts, sums, order and what is
 * allowed come ready in `groups`. A moved card changes place at once; the count and the sum stay the
 * ones of `groups`, dimmed, until it is saved.
 */
export function RecordBoard({
  label,
  addLabel,
  groups,
  groupField,
  lanes,
  subgroupField = null,
  fields,
  highlights,
  width,
  fit = false,
  compact,
  moves,
  selected,
  total,
  totalFields,
  ...callbacks
}: RecordBoardProps) {
  const actions = useStable({
    ...callbacks,
    onMore: (place: RowPlace) => callbacks.onMore?.(place) ?? Promise.resolve(),
  });
  const board = useRef<HTMLDivElement>(null);
  const instructions = useId();
  const [placed, setPlaced] = useState<readonly Placement[]>([]);
  const [folded, setFolded] = useState(nothing);

  const cells = useMemo(() => cellsOf(groups, lanes), [groups, lanes]);
  const placeOf = useMemo(
    () => new Map(cells.map(({ group }) => [group.id, group.place])),
    [cells],
  );
  const saved = useMemo(
    () =>
      arrange(cells, [...changed(cells, groupField, subgroupField), ...placed]).map((cell) =>
        placed.some((move) => move.to === cell.group.id)
          ? {
              ...cell,
              rows: cell.rows.map((row) =>
                placed.some((move) => move.id === row.id)
                  ? inPlace(row, cell.group.place, groupField, subgroupField)
                  : row,
              ),
            }
          : cell,
      ),
    [cells, groupField, subgroupField, placed],
  );

  const { drag, onPointerDown, onHandleKeyDown } = useBoardDrag({
    board,
    columns: saved,
    manual: moves.manual,
    across: lanes ? groups.length : 0,
    canEnter(id, from, to) {
      const [before, after] = [placeOf.get(from), placeOf.get(to)];
      const row = before && rowOf(id);
      if (!row || !after || (after.sub && folded.has(after.sub.id))) return false;
      return (
        allows(moves, before, after) &&
        (before.group.id === after.group.id || canChange(groupField, row)) &&
        (before.sub?.id === after.sub?.id || (!!subgroupField && canChange(subgroupField, row)))
      );
    },
    onDrop: (drop) => void move(drop),
  });
  const shown = useMemo(() => (drag ? arrange(saved, [drag]) : saved), [saved, drag]);

  const rowOf = (id: string) =>
    cells.flatMap(({ group }) => rowsIn(group.place)).find((row) => row.id === id);
  async function move({ id, from, to, position, by }: Drag) {
    const row = rowOf(id);
    const place = placeOf.get(to);
    if (!row || !place) return;
    const placement: Placement = { id, from, to, position };
    // The last place counts, but the columns it left before keep waiting for their sums.
    setPlaced((list) => [...list, placement]);
    const settle = () => setPlaced((list) => list.filter((item) => item !== placement));
    try {
      const done = await actions.onMove(row, place, position);
      settle();
      if (done !== false) return;
    } catch (error) {
      settle();
      actions.onProblem(
        problemOf(
          error,
          groupField.key,
          'Não foi possível mover. Confira a conexão e tente de novo.',
        ),
      );
    }
    // The card went back to another column, and the focus of the keyboard was lost with it.
    if (by !== 'keyboard') return;
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) focusHandle(id);
    });
  }

  const focusHandle = useCallback((id: string) => {
    const card = cardOf(board.current, id);
    card?.querySelector<HTMLElement>('[data-board-handle]')?.focus({ preventScroll: true });
    card?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, []);
  const byKeyboard = drag?.by === 'keyboard' ? drag : null;
  const held = useRef<string | null>(null);
  useLayoutEffect(() => {
    const id = byKeyboard?.id ?? held.current;
    held.current = byKeyboard?.id ?? null;
    // Given up in another column, the card is made again in its own, without the focus it had.
    if (id && (byKeyboard || document.activeElement === document.body)) focusHandle(id);
  }, [byKeyboard, focusHandle]);

  /** The columns whose number waits. */
  const waiting = useMemo(
    () =>
      new Set(
        placed.flatMap(({ from, to }) => {
          const [before, after] = [placeOf.get(from)?.group.id, placeOf.get(to)?.group.id];
          return before === after ? [] : [before ?? '', after ?? ''];
        }),
      ),
    [placed, placeOf],
  );
  const settings = {
    groupField,
    subgroupField,
    fields,
    highlights,
    compact,
    moves,
    addLabel,
    instructions,
    actions,
    selected,
    onPointerDown,
    onHandleKeyDown,
    total,
    totalFields,
  };

  return (
    <div className="relative flex min-h-0 min-w-0 flex-1">
      <p id={instructions} className="sr-only">
        Pressione espaço para pegar o cartão, as setas para escolher o lugar, espaço para soltar e
        Esc para cancelar.
      </p>
      <section
        ref={board}
        aria-label={label}
        aria-busy={placed.length > 0 || undefined}
        style={{ '--board-width': `${width}px` } as CSSProperties}
        data-gradual-scroll={lanes && ''}
        className={cn(
          'bg-surface-subtle flex min-h-0 min-w-0 flex-1 overscroll-contain rounded-b-xl px-1 pb-3',
          // Below the headings of the columns and of the lane, which stay on top.
          lanes ? 'scroll-pt-20 overflow-auto' : 'overflow-x-auto',
          fit && 'board-fit',
        )}
      >
        {lanes ? (
          <BoardLanes
            {...settings}
            groups={groups}
            lanes={lanes}
            cells={shown}
            waiting={waiting}
            dragged={drag}
            folded={folded}
            onFold={(lane) => {
              const next = new Set(folded);
              if (!next.delete(lane)) next.add(lane);
              setFolded(next);
            }}
          />
        ) : (
          <ul className={cn('flex min-h-0 gap-2', fit && 'flex-1')}>
            {shown.map(({ group, rows }) => (
              <BoardColumn
                key={group.id}
                {...settings}
                place={group.place}
                canCreate={group.canCreate}
                rows={rows}
                waiting={waiting.has(group.id)}
                dragged={drag?.to === group.id ? drag.id : null}
              />
            ))}
          </ul>
        )}
      </section>
      <DragAnnouncement drag={byKeyboard} cells={shown} />
    </div>
  );
}

/** Says out loud where the card is while the keyboard moves it. */
function DragAnnouncement({ drag, cells }: { drag: Drag | null; cells: readonly BoardCell[] }) {
  const cell = drag && cells.find(({ group }) => group.id === drag.to);
  const name = cell?.rows.find((row) => row.id === drag?.id)?.name;
  const text =
    cell && name ? `${name}: ${placeName(cell.group.place)}, posição ${drag.position + 1}` : '';
  return <DragVoice text={text} />;
}
