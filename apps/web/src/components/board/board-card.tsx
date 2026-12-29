'use client';

import { GripVertical } from 'lucide-react';
import {
  memo,
  useCallback,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { NameAvatar } from '@/components/base/name-avatar';
import { RecordLink } from '@/components/base/record-link';
import { inSentence } from '@/lib/in-sentence';
import { cn } from '@/lib/utils';
import {
  canChange,
  FieldCell,
  FieldIcon,
  openBeside,
  type RecordField,
  type RecordRow,
} from '../fields';
import { HighlightDots } from '../table';
import { CheckBox } from '../table/check-box';
import { useTouch } from '../table/use-touch';
import type { CardSettings } from './types';

export interface CardDragHandlers {
  onPointerDown: (event: ReactPointerEvent<HTMLElement>, id: string) => void;
  onHandleKeyDown: (event: ReactKeyboardEvent, id: string) => void;
}

/** The name is the heading of the card. */
export const linesOf = (fields: readonly RecordField[]) =>
  fields.filter(({ key }) => key !== 'name');
/** `--card-row` in touch.css, and the heading. */
export const cardHeight = (lines: number, touch: boolean) =>
  (touch ? 44 : 40) + (lines && 10 + lines * (touch ? 40 : 32));

/** One line of the card. The name of the field shows above it with the mouse. */
const CardLine = memo(function CardLine({
  row,
  field,
  onSave,
}: {
  row: RecordRow;
  field: RecordField;
  onSave: (field: RecordField, value: unknown) => Promise<void>;
}) {
  const line = useRef<HTMLDivElement>(null);
  const empty = row.values[field.key] == null && !field.render && !canChange(field, row);
  return (
    <div
      ref={line}
      className="group/line relative z-1 flex h-(--card-row) items-center hover:z-2 focus-within:z-2"
    >
      <span
        // Invisible, not only transparent: hundreds of transparent ones made scrolling a column slow.
        className="text-ink-tertiary bg-active pointer-events-none invisible absolute bottom-full left-0 flex h-5 max-w-full -translate-y-[3px] items-center gap-1 rounded-t-md px-2.5 text-[10px] leading-5 opacity-0 shadow-sm transition-[opacity,translate,visibility] duration-150 ease-out group-hover/line:visible group-hover/line:translate-y-0 group-hover/line:opacity-100"
      >
        <FieldIcon type={field.type} />
        <span className="truncate">{field.label}</span>
      </span>
      <div className="h-full min-w-0 flex-1">
        {empty ? (
          <span className="text-ink-faint text-small flex h-full items-center gap-[5px] px-2.5">
            <FieldIcon type={field.type} className="size-3.5 shrink-0 text-current" />
            <span className="truncate">Sem {inSentence(field.label)}</span>
          </span>
        ) : (
          <FieldCell
            field={field}
            row={row}
            place="card"
            onSave={onSave}
            onExit={(to) => openBeside(line.current?.closest('article') ?? null, field.key, to)}
          />
        )}
      </div>
    </div>
  );
});

/**
 * A record in a column. The whole card is a link to it (Ctrl and the middle button open another
 * tab), except for the values, that edit in place. It is drawn again only when its own row changes.
 */
export const BoardCard = memo(function BoardCard({
  row,
  groupField,
  subgroupField,
  fields,
  highlights,
  compact,
  moves,
  selected,
  dragged,
  instructions,
  actions,
  onPointerDown,
  onHandleKeyDown,
}: Omit<CardSettings, 'addLabel'> & {
  row: RecordRow;
  selected: boolean;
  dragged: boolean;
} & CardDragHandlers) {
  const { href } = row;
  const movable =
    (moves.group && canChange(groupField, row)) ||
    (moves.sub && !!subgroupField && canChange(subgroupField, row)) ||
    // Only the order changes, which is of the view.
    (moves.manual && !moves.group);
  const onSave = useCallback(
    (field: RecordField, value: unknown) => actions.onSave(row, field, value),
    [actions, row],
  );
  const lines = compact ? [] : linesOf(fields);
  const touch = useTouch();

  return (
    <li>
      <article
        data-testid="board-card"
        data-record-id={row.id}
        data-dragged={dragged ? '' : undefined}
        onPointerDown={movable ? (event) => onPointerDown(event, row.id) : undefined}
        onDragStart={(event) => event.preventDefault()}
        style={{ containIntrinsicSize: `auto ${cardHeight(lines.length, touch)}px` }}
        className={cn(
          'board-card group/card bg-elevated shadow-panel relative rounded-lg select-none',
          lines.length > 0 && 'px-0.5 pb-2',
        )}
      >
        <div
          className={cn(
            'h-10 pt-1 pointer-coarse:h-11 pointer-coarse:pt-1.5',
            lines.length > 0 ? 'border-line mb-0.5 border-b' : 'px-0.5',
          )}
        >
          <div className="group-hover/card:bg-hover flex h-8 items-center gap-2 rounded-cell px-2.5 transition-colors duration-150">
            <NameAvatar
              name={row.picture ?? row.name}
              className="size-4 rounded-[6px] text-[8px]"
            />
            {href ? (
              <RecordLink
                href={href}
                draggable={false}
                className="text-ink min-w-0 flex-1 truncate text-[13px] font-medium outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-ring"
              >
                {row.name}
              </RecordLink>
            ) : (
              <span className="text-ink min-w-0 flex-1 truncate text-[13px] font-medium">
                {row.name}
              </span>
            )}
            {row.badge && !selected ? (
              <span className="text-ink-soft shrink-0 text-xs group-hover/card:hidden [&_svg]:size-3.5">
                {row.badge}
              </span>
            ) : null}
            <span className="relative z-1 empty:hidden">
              <HighlightDots row={row} highlights={highlights} place="card" />
            </span>
            {movable && (
              <button
                type="button"
                data-board-handle=""
                aria-label={`Mover ${row.name}`}
                aria-describedby={instructions}
                onKeyDown={(event) => onHandleKeyDown(event, row.id)}
                className="bg-active text-ink-soft focus-visible:ring-ring pointer-events-none absolute top-2.5 right-2 z-3 grid size-5 place-items-center rounded-sm opacity-0 outline-none focus:opacity-100 focus-visible:ring-2"
              >
                <GripVertical aria-hidden className="size-3.5" />
              </button>
            )}
            <span
              className={cn(
                'relative z-1 h-4 w-4 shrink-0 transition-[width,margin,opacity] duration-150 pointer-coarse:[&>label]:absolute pointer-coarse:[&>label]:-top-3 pointer-coarse:[&>label]:-left-3 pointer-coarse:[&>label]:h-11',
                !selected &&
                  '-ml-2 w-0 opacity-0 group-hover/card:ml-0 group-hover/card:w-4 group-hover/card:opacity-100 has-focus-visible:ml-0 has-focus-visible:w-4 has-focus-visible:opacity-100 [@media(hover:none)]:ml-0 [@media(hover:none)]:w-4 [@media(hover:none)]:opacity-100',
              )}
            >
              <CheckBox
                label={`Selecionar ${row.name}`}
                checked={selected}
                focusable
                onToggle={(extend) => actions.onSelect(row, extend)}
              />
            </span>
          </div>
        </div>
        {lines.map((field) => (
          <CardLine key={field.key} row={row} field={field} onSave={onSave} />
        ))}
      </article>
    </li>
  );
});
