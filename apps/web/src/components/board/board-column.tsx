'use client';

import { Plus, X } from 'lucide-react';
import { memo, useState } from 'react';
import { NameAvatar } from '@/components/base/name-avatar';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { RecordField } from '../fields';
import { toneDot, ToneMark } from '../fields/tones';
import type { ListGroup, ListLane } from '../table';
import { CellCards, type CellCardsProps } from './board-cell';
import { ColumnTotalMenu, type ColumnTotalProps } from './column-total';

/** What the records of a group have in common, before its name: a record, or an option. */
export function GroupMark({
  field,
  part: { id, record },
}: {
  field: RecordField | null;
  part: ListLane;
}) {
  if (record?.appearance) return <ToneMark appearance={record.appearance} />;
  if (record) return <NameAvatar name={record.name} className="size-5 rounded-md" />;
  const { icon, color } = field?.choices?.find((choice) => choice.id === id) ?? {};
  if (icon) return <ToneMark appearance={{ icon, color: color ?? 'slate' }} />;
  if (!color) return null;
  return <span className={cn('size-2 shrink-0 rounded-full', toneDot(color))} />;
}

/** The heading of a column. While a move is being saved, its number is the old one, dimmed. */
export function ColumnHeading({
  group,
  field,
  waiting,
  onAdd,
  onHideNoValue,
  ...total
}: {
  group: ListGroup;
  /** The one that separates the columns. */
  field: RecordField;
  waiting: boolean;
  onAdd: (() => void) | null;
  onHideNoValue: (() => void) | undefined;
} & ColumnTotalProps) {
  const { id, label, count } = group;
  const hide = `Tirar a coluna ${label}`;
  return (
    <header className="flex h-10 shrink-0 items-center gap-2 pt-1 pr-4 pl-3.5">
      {id ? (
        <>
          <GroupMark field={field} part={group} />
          <h2 className="text-ink-soft min-w-0 truncate text-[13px] font-normal" title={label}>
            {label}
          </h2>
        </>
      ) : (
        <div className="border-line-normal text-ink-tertiary flex h-[25px] min-w-0 items-center gap-1 rounded-full border border-dashed px-2 text-[13px] font-medium has-[button]:pr-1">
          <h2 className="truncate">{label}</h2>
          {onHideNoValue && (
            <button
              type="button"
              aria-label={hide}
              title={hide}
              onClick={onHideNoValue}
              className="hover:text-ink focus-visible:ring-ring grid size-4 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-2"
            >
              <X aria-hidden className="size-3" />
            </button>
          )}
        </div>
      )}
      <p className="sr-only" data-testid="board-count">
        {count}
      </p>
      <div className="ml-auto flex shrink-0 items-center">
        {onAdd && (
          <Button
            variant="ghost"
            size="icon-xs"
            className="text-ink-tertiary hover:text-ink rounded-full [&_svg]:size-4!"
            onClick={onAdd}
            aria-label={`Adicionar em ${label}`}
          >
            <Plus />
          </Button>
        )}
        {total.totalFields.length > 0 && (
          <ColumnTotalMenu group={label} text={group.columnTotal} dimmed={waiting} {...total} />
        )}
      </div>
    </header>
  );
}

/**
 * A column that scrolls by itself, under its heading. Its scrollbar takes room only when there is
 * one. Without a background of its own the browser would paint it again at each step.
 */
export const BoardColumn = memo(function BoardColumn({
  waiting,
  total,
  totalFields,
  ...cell
}: Omit<CellCardsProps, 'creating' | 'onCreating'> &
  Omit<ColumnTotalProps, 'onTotal'> & { waiting: boolean }) {
  const [creating, setCreating] = useState(false);
  const { group } = cell.place;
  return (
    <li
      data-testid="board-column"
      data-board-group={group.id}
      data-gradual-scroll=""
      className="board-column bg-surface-subtle group/column hover:[&::-webkit-scrollbar-thumb]:bg-line-normal min-h-0 scroll-pt-10 overflow-y-auto overscroll-y-contain [scrollbar-color:auto] [scrollbar-width:auto] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full"
    >
      <div className="board-ground flex min-h-full flex-col rounded-lg">
        <div className="bg-surface-subtle sticky top-0 z-3">
          <div className="board-ground rounded-t-lg">
            <ColumnHeading
              group={group}
              field={cell.groupField}
              waiting={waiting}
              onAdd={cell.canCreate ? () => setCreating(true) : null}
              onHideNoValue={cell.actions.onHideNoValue}
              total={total}
              totalFields={totalFields}
              onTotal={cell.actions.onTotal}
            />
          </div>
        </div>
        <div className="flex flex-col gap-2 p-2">
          <CellCards {...cell} creating={creating} onCreating={setCreating} />
        </div>
      </div>
    </li>
  );
});
