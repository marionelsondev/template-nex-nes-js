'use client';

import { ArrowDown, ArrowUp, CaseSensitive, type LucideIcon } from 'lucide-react';
import { memo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Popover, PopoverAnchor } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { FieldIcon, type FieldSummary } from '../fields';
import { CheckBox } from './check-box';
import { ColumnMenu } from './column-menu';
import type { ListColumn, TableView } from './columns';
import { dragColumn } from './drag-column';
import { cellStyle, lineColor, pinnedName, pinnedSelect } from './table-row';
import type { RecordTableProps, TableActions } from './types';
import { HEAD_LINE, NAME_COLUMN, SELECT_COLUMN } from './use-grid-focus';
import { columnWidth, dragWidth } from './use-widths';

interface HeaderCellProps {
  root: RefObject<HTMLElement | null>;
  icon: LucideIcon | undefined;
  column: ListColumn;
  position: number;
  last: boolean;
  sort: RecordTableProps['sort'];
  summary: FieldSummary | undefined;
  focusable: boolean;
  filterable: boolean;
  actions: TableActions;
}

const HeaderCell = memo(function HeaderCell(props: HeaderCellProps) {
  const {
    root,
    column,
    position,
    sort,
    focusable,
    actions,
    icon: NameIcon = CaseSensitive,
  } = props;
  const { key, label, field } = column;
  const name = position === NAME_COLUMN;
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const sorted = sort.field === field.key;
  const Arrow = sorted && sort.desc ? ArrowDown : ArrowUp;

  return (
    <div
      role="columnheader"
      aria-colindex={position + 1}
      aria-sort={sorted ? (sort.desc ? 'descending' : 'ascending') : undefined}
      data-column-header={key}
      data-pinned={name ? '' : undefined}
      style={{ width: columnWidth(position) }}
      className={cn(
        cellStyle,
        'group/head bg-surface text-ink-tertiary flex',
        name && pinnedName,
        'data-dragged:bg-hover',
      )}
      onPointerDown={name ? undefined : (event) => dragColumn(event, key, actions)}
    >
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverAnchor asChild>
          <span aria-hidden="true" className="pointer-events-none absolute inset-0" />
        </PopoverAnchor>
        <button
          ref={button}
          type="button"
          data-column={position}
          tabIndex={focusable ? 0 : -1}
          aria-haspopup="dialog"
          aria-expanded={open}
          title={field.description}
          onClick={() => setOpen(true)}
          onKeyDown={(event) => {
            const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
            if (!step || !event.altKey || name) return;
            // Alt and the left arrow would leave the page.
            event.preventDefault();
            const to = position - 1 + step;
            if (to < NAME_COLUMN || (step > 0 && props.last)) return;
            const pressed = event.currentTarget;
            actions.move(key, to);
            requestAnimationFrame(() => pressed.focus());
          }}
          className="focus-visible:ring-ring flex min-w-0 flex-1 items-center gap-1.5 px-2.5 text-xs outline-none select-none focus-visible:ring-2 focus-visible:ring-inset"
        >
          <span className="shrink-0 [&_svg]:size-3">
            {name ? <NameIcon aria-hidden="true" /> : <FieldIcon type={field.type} />}
          </span>
          <span className="truncate">{label}</span>
        </button>
        <ColumnMenu
          column={column}
          name={name}
          summary={props.summary}
          onRename={(next) => actions.onRename(key, next)}
          onSummary={(summary) => actions.onSummary(key, summary)}
          onFilter={
            props.filterable && field.operators?.length !== 0
              ? () => actions.onFilter(field.key)
              : undefined
          }
          onDuplicate={
            name
              ? undefined
              : () => {
                  actions.onDuplicate(key);
                  button.current?.focus();
                }
          }
          onHide={
            name
              ? undefined
              : () => {
                  // The focus goes to the column before it.
                  actions.leave(HEAD_LINE, position - 1, 'stay');
                  actions.onHide(key);
                }
          }
          close={() => setOpen(false)}
          onClosed={() => button.current?.focus()}
        />
      </Popover>
      {field.sortable === false ? null : (
        <button
          type="button"
          tabIndex={-1}
          aria-label={`Ordenar por ${label}`}
          onClick={() => actions.onSort(field.key, sorted && !sort.desc)}
          className={cn(
            'absolute top-1.5 right-2 pointer-coarse:top-2 pointer-coarse:right-4.5 grid size-6 place-items-center rounded-full transition-opacity duration-200 ease-out [&_svg]:size-3.5',
            sorted
              ? 'bg-surface-subtle text-ink'
              : 'bg-surface hover:text-ink opacity-0 group-hover/head:opacity-100 pointer-coarse:opacity-100',
          )}
        >
          <Arrow />
        </button>
      )}
      <div
        aria-hidden="true"
        data-resize={key}
        onPointerDown={(event) =>
          dragWidth(root, event, position, (width) => actions.onWidth(key, width))
        }
        className="after:bg-ink-tertiary absolute inset-y-0 -right-px z-1 w-[11px] cursor-col-resize touch-none after:absolute after:inset-y-0 after:right-0 after:w-[5px] after:opacity-0 after:transition-opacity after:duration-100 after:content-[''] hover:after:opacity-100 active:after:opacity-100"
      />
    </div>
  );
});

interface TableHeaderProps {
  root: RefObject<HTMLElement | null>;
  icon: LucideIcon | undefined;
  columns: ListColumn[];
  group: string | null;
  sort: RecordTableProps['sort'];
  summaries: TableView['summaries'];
  /** The column the Tab key reaches, when it is in the header. */
  focused: number | null;
  allSelected: boolean;
  filterable: boolean;
  addColumn: ReactNode;
  actions: TableActions;
}

/** Drawn only when the columns change: scrolling and selecting do not touch it. */
export const TableHeader = memo(function TableHeader(props: TableHeaderProps) {
  const { root, icon, columns, group, sort, summaries, focused, addColumn, actions } = props;
  return (
    <div
      role="row"
      aria-rowindex={1}
      data-line={HEAD_LINE}
      className="bg-surface sticky top-0 z-10 flex h-(--table-row) w-full min-w-(--total)"
    >
      {group ? <div className="bg-surface sticky left-0 z-2 w-5 shrink-0" /> : null}
      <div
        role="columnheader"
        aria-colindex={SELECT_COLUMN + 1}
        className={cn(cellStyle, pinnedSelect, 'bg-surface')}
      >
        <CheckBox
          label="Selecionar todas as linhas"
          checked={props.allSelected}
          focusable={focused === SELECT_COLUMN}
          onToggle={actions.selectAll}
        />
      </div>
      {columns.map((column, index) => (
        <HeaderCell
          key={column.key}
          root={root}
          icon={icon}
          column={column}
          position={index + 1}
          last={index === columns.length - 1}
          sort={sort}
          summary={summaries[column.key]}
          focusable={focused === index + 1}
          filterable={props.filterable}
          actions={actions}
        />
      ))}
      <div className={cn('flex-1 border-b', lineColor)} />
      {addColumn ? (
        <div
          className={cn(
            'bg-surface sticky right-0 z-3 grid w-9 shrink-0 place-items-center border-b',
            lineColor,
          )}
        >
          {addColumn}
        </div>
      ) : null}
    </div>
  );
});
