'use client';

import { ChevronDown } from 'lucide-react';
import { memo, useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import type { ListGroup, ListLane } from '../table';
import { keyOf } from '../table/places';
import type { BoardCell } from './arrange';
import { CellCards, type CellCardsProps } from './board-cell';
import { ColumnHeading, GroupMark } from './board-column';
import type { ColumnTotalProps } from './column-total';

/** The lanes drawn from the start: more than a screen. The others wait until they get near. */
const FIRST_LANES = 3;
/** About the height of a lane that was not drawn yet. */
const LANE_HEIGHT = 240;

type Shared = Omit<
  CellCardsProps,
  'place' | 'canCreate' | 'rows' | 'dragged' | 'creating' | 'onCreating'
>;

const LaneCell = memo(function LaneCell(cell: Omit<CellCardsProps, 'creating' | 'onCreating'>) {
  const [creating, setCreating] = useState(false);
  return (
    <li
      data-board-group={keyOf(cell.place)}
      data-testid="board-cell"
      className="board-cell board-ground group/column flex flex-col gap-2 p-2"
    >
      <CellCards {...cell} creating={creating} onCreating={setCreating} />
    </li>
  );
});

/** Once near the screen, a lane stays drawn. */
function useNear(from: boolean) {
  const [near, setNear] = useState(from || typeof IntersectionObserver === 'undefined');
  const place = useRef<HTMLElement>(null);
  useEffect(() => {
    if (near || !place.current) return;
    const observer = new IntersectionObserver(
      (entries) => entries.some((entry) => entry.isIntersecting) && setNear(true),
      { root: place.current.closest('[data-gradual-scroll]'), rootMargin: '800px 0px' },
    );
    observer.observe(place.current);
    return () => observer.disconnect();
  }, [near]);
  return { near, place };
}

function Lane({
  lane,
  cells,
  index,
  dragged,
  folded,
  onFold,
  shared,
}: {
  lane: ListLane;
  cells: readonly BoardCell[];
  index: number;
  dragged: { id: string; to: string } | null;
  folded: boolean;
  onFold: () => void;
  shared: Shared;
}) {
  const { near, place } = useNear(index < FIRST_LANES);
  const { id, label, count } = lane;
  const entered = !!dragged && cells.some(({ group }) => group.id === dragged.to);
  return (
    <section ref={place} aria-label={label} className="flex flex-col last:flex-1">
      <header className="bg-surface-sunken sticky top-10 z-4 h-9">
        <div className="sticky left-0 flex h-full w-max max-w-[80vw] items-center gap-2 pr-3 pl-2">
          <button
            type="button"
            aria-expanded={!folded}
            aria-label={folded ? `Abrir ${label}` : `Fechar ${label}`}
            onClick={onFold}
            className="text-ink-tertiary hover:text-ink focus-visible:ring-ring grid size-5 shrink-0 place-items-center rounded-sm outline-none focus-visible:ring-2"
          >
            <ChevronDown
              aria-hidden
              className={cn('size-3 transition-transform duration-150', folded && '-rotate-90')}
            />
          </button>
          <GroupMark field={shared.subgroupField} part={lane} />
          <h3
            title={label}
            className={cn(
              'min-w-0 truncate text-[13px] leading-9 font-normal',
              id ? 'text-ink-soft' : 'text-ink-tertiary italic',
            )}
          >
            {label}
          </h3>
          <span data-testid="lane-count" className="text-ink-tertiary shrink-0 text-xs">
            {count}
          </span>
        </div>
      </header>
      {!folded &&
        (near || entered ? (
          <ul className="flex flex-1 gap-2">
            {cells.map(({ group, rows }) => (
              <LaneCell
                key={group.id}
                {...shared}
                place={group.place}
                canCreate={group.canCreate}
                rows={rows}
                dragged={dragged?.to === group.id ? dragged.id : null}
              />
            ))}
          </ul>
        ) : (
          <div style={{ height: LANE_HEIGHT }} />
        ))}
    </section>
  );
}

/** The columns with their headings on top, cut by a lane for each group inside them. */
export function BoardLanes({
  groups,
  lanes,
  cells,
  waiting,
  dragged,
  folded,
  onFold,
  total,
  totalFields,
  ...shared
}: Shared &
  Omit<ColumnTotalProps, 'onTotal'> & {
    groups: readonly ListGroup[];
    lanes: readonly ListLane[];
    /** One lane after the other. */
    cells: readonly BoardCell[];
    waiting: ReadonlySet<string>;
    dragged: { id: string; to: string } | null;
    folded: ReadonlySet<string>;
    onFold: (lane: string) => void;
  }) {
  return (
    <div className="board-lanes flex min-h-full w-max flex-col self-start in-[.board-fit]:w-full">
      <ul className="bg-surface-subtle sticky top-0 z-5 flex gap-2">
        {groups.map((group) => (
          <li
            key={group.id}
            data-testid="board-column"
            className="board-cell board-ground rounded-t-lg"
          >
            <ColumnHeading
              group={group}
              field={shared.groupField}
              waiting={waiting.has(group.id)}
              onAdd={null}
              onHideNoValue={shared.actions.onHideNoValue}
              total={total}
              totalFields={totalFields}
              onTotal={shared.actions.onTotal}
            />
          </li>
        ))}
      </ul>
      {lanes.map((lane, index) => (
        <Lane
          key={lane.id}
          lane={lane}
          index={index}
          cells={cells.slice(index * groups.length, (index + 1) * groups.length)}
          dragged={dragged}
          folded={folded.has(lane.id)}
          onFold={() => onFold(lane.id)}
          shared={shared}
        />
      ))}
    </div>
  );
}
