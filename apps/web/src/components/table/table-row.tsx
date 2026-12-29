'use client';

import { GripVertical } from 'lucide-react';
import { memo } from 'react';
import { cn } from '@/lib/utils';
import { FieldCell, type RecordField, type RecordRow } from '../fields';
import { CheckBox } from './check-box';
import type { ListColumn } from './columns';
import type { Highlight } from './highlight-dots';
import { NameCell } from './name-cell';
import { RelationPreview } from './relation-preview';
import type { TableActions } from './types';
import { NAME_COLUMN, SELECT_COLUMN } from './use-grid-focus';
import { columnWidth } from './use-widths';

/** The lines of the grid: fainter than the other borders in the dark theme. */
export const lineColor = 'border-[light-dark(var(--color-line),var(--color-tint-soft))]';
/** What every cell has: its size and the lines below and beside it. */
export const cellStyle = `relative h-full shrink-0 border-r border-b ${lineColor}`;
/** What stays when the table scrolls sideways. */
export const pinnedName =
  "sticky left-(--pinned) z-2 after:pointer-events-none after:absolute after:inset-y-0 after:left-full after:w-2.5 after:bg-linear-to-r after:from-scrim/20 after:to-transparent after:opacity-0 after:content-[''] group-data-scrolled/table:after:opacity-100";
export const pinnedSelect =
  // The shadow closes the hair that some screens leave between two pinned columns.
  'sticky left-(--gutter) z-2 w-(--select) shadow-[1px_0_0_var(--color-surface)]';

/** The margin of a group and its border, which cover what scrolls below them. */
export const Gutter = () => (
  <div aria-hidden="true" className="bg-surface sticky left-0 z-2 h-full w-5 shrink-0 pl-3">
    <div className="bg-surface-subtle h-full" />
  </div>
);

interface CellProps {
  field: RecordField;
  row: RecordRow;
  line: string;
  column: number;
  highlights: readonly Highlight[] | undefined;
  opens: boolean;
  selected: boolean;
  /** The cell the Tab key reaches. */
  focusable: boolean;
  actions: TableActions;
}

const Cell = memo(function Cell(props: CellProps) {
  const { field, row, line, column, selected, focusable, actions } = props;
  const name = column === NAME_COLUMN;
  return (
    <div
      role="gridcell"
      aria-colindex={column + 1}
      style={{ width: columnWidth(column) }}
      className={cn(
        cellStyle,
        'hover:bg-hover transition-colors duration-150',
        selected ? 'bg-hover' : 'bg-surface',
        name && pinnedName,
        // What was refused is written over the next row.
        name && 'has-[[role=alert]]:z-4',
      )}
    >
      {name ? (
        <NameCell
          field={field}
          row={row}
          line={line}
          highlights={props.highlights}
          opens={props.opens}
          focusable={focusable}
          actions={actions}
        />
      ) : (
        <RelationPreview field={field} row={row}>
          <FieldCell
            field={field}
            row={row}
            place="table"
            onSave={(changed, value) => actions.onSave(row, changed, value)}
            onExit={(to) => actions.leave(line, column, to)}
            trigger={{ tabIndex: focusable ? 0 : -1, 'data-column': column }}
          />
        </RelationPreview>
      )}
    </div>
  );
});

/** Each column that is drawn, and together the ones between them that are not. */
function pieces(columns: number, isDrawn: (column: number) => boolean) {
  const all: (number | number[])[] = [];
  for (let column = 1; column <= columns; column++) {
    const last = all.at(-1);
    if (isDrawn(column)) all.push(column);
    else if (Array.isArray(last)) last.push(column);
    else all.push([column]);
  }
  return all;
}

export const TableRow = memo(function TableRow({
  row,
  columns,
  highlights,
  opens,
  line,
  top,
  index,
  selected,
  movable,
  focused,
  grouped,
  first,
  last,
  actions,
}: {
  row: RecordRow;
  columns: ListColumn[];
  highlights: readonly Highlight[] | undefined;
  opens: boolean;
  line: string;
  top: number;
  /** Its position in the whole table. */
  index: number;
  selected: boolean;
  movable: boolean;
  /** The column the Tab key reaches, when it is in this row. */
  focused: number | null;
  grouped: boolean;
  /** The columns on the screen. The others only leave their place. */
  first: number;
  last: number;
  actions: TableActions;
}) {
  const isDrawn = (column: number) =>
    column === NAME_COLUMN || column === focused || (column >= first && column <= last);
  return (
    <div
      role="row"
      aria-rowindex={index}
      aria-selected={selected}
      data-line={line}
      data-row=""
      style={{ top }}
      className="group/row absolute left-0 flex h-(--table-row) w-(--total)"
    >
      {grouped ? <Gutter /> : null}
      <div
        role="gridcell"
        aria-colindex={SELECT_COLUMN + 1}
        className={cn(
          cellStyle,
          pinnedSelect,
          'group/select hover:bg-hover',
          selected ? 'bg-hover' : 'bg-surface',
        )}
      >
        {movable ? (
          // For the mouse; with the keyboard, Alt and the arrows.
          <span
            aria-hidden="true"
            data-row-handle=""
            title="Arrastar para mudar de lugar"
            onPointerDown={(event) => actions.grab(event, line)}
            className={cn(
              'text-ink-faint hover:text-ink-tertiary absolute inset-y-0 z-1 grid cursor-grab touch-none place-items-center active:cursor-grabbing',
              grouped
                ? 'left-1 w-6'
                : 'left-0 w-2.5 opacity-0 group-hover/row:opacity-100 pointer-coarse:w-6 pointer-coarse:opacity-100',
            )}
          >
            <GripVertical className="size-3.5" />
          </span>
        ) : null}
        <CheckBox
          label={`Selecionar ${row.name}`}
          checked={selected}
          focusable={focused === SELECT_COLUMN}
          onToggle={(extend) => actions.toggle(line, extend)}
        />
      </div>
      {pieces(columns.length, isDrawn).map((piece) => {
        if (Array.isArray(piece))
          return (
            <div
              key={`from-${piece[0]}`}
              className="shrink-0"
              style={{ width: `calc(${piece.map(columnWidth).join(' + ')})` }}
            />
          );
        const { key, field } = columns[piece - 1]!;
        return (
          <Cell
            key={key}
            field={field}
            row={row}
            highlights={highlights}
            opens={opens}
            line={line}
            column={piece}
            selected={selected}
            focusable={focused === piece}
            actions={actions}
          />
        );
      })}
    </div>
  );
});
