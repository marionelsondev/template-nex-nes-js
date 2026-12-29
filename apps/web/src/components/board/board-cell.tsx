'use client';

import { Loader2, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNearRows } from '@/lib/use-near-rows';
import { cn } from '@/lib/utils';
import type { RecordRow } from '../fields';
import type { RowPlace } from '../table';
import { rowsIn } from '../table/places';
import { useTouch } from '../table/use-touch';
import { BoardCard, cardHeight, linesOf, type CardDragHandlers } from './board-card';
import { BoardDraft } from './board-draft';
import { placeName } from './place-name';
import type { CardActions, CardSettings } from './types';
import { useHeldEnd } from './use-held-end';

/** The cards of the first drawing: enough to pass the height of a large screen. */
const FIRST_CARDS = 8;
const FIRST_COMPACT = 30;
/** Between two cards. */
const GAP = 8;

/** Asks for the next page by itself when the end gets near; the button is for whoever insists. */
function MoreCards({
  place,
  paused,
  onMore,
}: {
  place: RowPlace;
  /** Only the button asks: a card is being written here, and more of them would push it away. */
  paused: boolean;
  onMore: CardActions['onMore'];
}) {
  const shown = rowsIn(place).length;
  const asked = useRef(-1);
  const [state, setState] = useState<'idle' | 'loading' | 'failed'>('idle');
  const [end, setEnd] = useState<HTMLButtonElement | null>(null);
  const load = useRef(() => {});
  useEffect(() => {
    load.current = () => {
      setState('loading');
      onMore(place).then(
        () => setState('idle'),
        () => setState('failed'),
      );
    };
  });
  useEffect(() => {
    if (paused || !end || state !== 'idle' || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        // Once for each page: an answer with nothing new is not asked for again.
        if (asked.current === shown || !entries.some((entry) => entry.isIntersecting)) return;
        asked.current = shown;
        load.current();
      },
      { root: end.closest('[data-gradual-scroll]'), rootMargin: '800px 0px' },
    );
    observer.observe(end);
    return () => observer.disconnect();
  }, [paused, end, state, shown]);
  return (
    <button
      ref={setEnd}
      type="button"
      disabled={state === 'loading'}
      onClick={() => load.current()}
      className="text-ink-tertiary hover:text-ink flex h-7.5 shrink-0 items-center justify-center gap-1.5 rounded-sm text-[13px]"
    >
      {state === 'loading' && <Loader2 aria-hidden className="size-3.5 animate-spin" />}
      {state === 'failed' ? 'Não carregou. Tentar de novo' : 'Carregar mais'}
    </button>
  );
}

export interface CellCardsProps extends CardSettings, CardDragHandlers {
  place: RowPlace;
  canCreate: boolean;
  rows: readonly RecordRow[];
  selected: ReadonlySet<string>;
  /** The card being dragged, when it is here. */
  dragged: string | null;
  /** The new card is being written. The button of the heading opens it too. */
  creating: boolean;
  onCreating: (creating: boolean) => void;
}

/** The cards of a place of the board, and what comes after them: more of them, or a new one. */
export function CellCards({
  place,
  canCreate,
  rows,
  selected,
  dragged,
  creating,
  onCreating,
  addLabel,
  ...card
}: CellCardsProps) {
  const { actions, compact, fields, groupField, subgroupField } = card;
  const touch = useTouch();
  const { list, draw } = useNearRows(rows, {
    first: compact ? FIRST_COMPACT : FIRST_CARDS,
    height: cardHeight(compact ? 0 : linesOf(fields).length, touch),
    gap: GAP,
    keep: dragged,
  });
  const held = useHeldEnd(creating, list);
  return (
    <>
      <ul ref={list} aria-label={placeName(place)} className="flex flex-col gap-2 empty:hidden">
        {draw((row) => (
          <BoardCard
            key={row.id}
            row={row}
            selected={selected.has(row.id)}
            dragged={dragged === row.id}
            {...card}
          />
        ))}
      </ul>
      {(place.sub ?? place.group).hasMore && (
        <MoreCards place={place} paused={held} onMore={actions.onMore} />
      )}
      {creating ? (
        <BoardDraft
          place={place}
          groupField={groupField}
          subgroupField={subgroupField}
          fields={compact ? [] : fields}
          onSave={(name) => actions.onAdd(name, place)}
          onClose={() => onCreating(false)}
        />
      ) : (
        canCreate && (
          <button
            type="button"
            aria-label={place.sub ? `${addLabel}: ${placeName(place)}` : undefined}
            onClick={() => onCreating(true)}
            className={cn(
              'border-line-normal text-ink-tertiary/65 hover:text-ink-soft flex h-7.5 shrink-0 items-center justify-center gap-1.5 rounded-sm border border-dashed text-[13px] transition-opacity',
              rows.length > 0 &&
                'opacity-0 group-hover/column:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100',
            )}
          >
            <Plus aria-hidden className="size-3.5" />
            {addLabel}
          </button>
        )
      )}
    </>
  );
}
