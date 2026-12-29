import { memo } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import type { RecordField } from '../fields';
import type { ListColumn, TableView } from './columns';
import { GroupHeading } from './group-heading';
import type { Highlight } from './highlight-dots';
import type { TableLine } from './lines';
import { NewRow } from './new-row';
import type { RowMoves } from './places';
import { SummaryCells } from './summary-cells';
import { Gutter, TableRow, cellStyle, pinnedName, pinnedSelect } from './table-row';
import type { SimilarSearch, TableActions } from './types';
import { NAME_COLUMN } from './use-grid-focus';
import { columnWidth } from './use-widths';

/** A row on its way, in the columns of the view. */
export const PendingRow = memo(function PendingRow({
  columns,
  top,
  grouped,
}: {
  columns: ListColumn[];
  /** Undefined: one below the other, while there is nothing yet. */
  top?: number;
  grouped: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      style={{ top }}
      className={cn('left-0 flex h-(--table-row) w-(--total)', top !== undefined && 'absolute')}
    >
      {grouped ? <Gutter /> : null}
      <div
        className={cn(cellStyle, pinnedSelect, 'bg-surface flex items-center justify-end pr-2.5')}
      >
        <Skeleton className="bg-surface-subtle size-4 rounded-sm" />
      </div>
      {columns.map(({ key }, index) => (
        <div
          key={key}
          style={{ width: columnWidth(index + 1) }}
          className={cn(
            cellStyle,
            'bg-surface flex items-center px-2.5',
            index + 1 === NAME_COLUMN && pinnedName,
          )}
        >
          <Skeleton className="bg-surface-subtle h-2.5 w-full" />
        </div>
      ))}
    </div>
  );
});

interface LineProps {
  line: TableLine;
  /** What the new row asks for. */
  nameLabel: string | undefined;
  /** A row can be shown beside the table. */
  opens: boolean;
  columns: ListColumn[];
  group: RecordField | null;
  subgroup: RecordField | null;
  summaries: TableView['summaries'];
  highlights: readonly Highlight[] | undefined;
  selected: ReadonlySet<string>;
  moves: RowMoves;
  /** The records of a group may go to another one, all at once. */
  regroups: boolean;
  /** The first and the last column on the screen. */
  shown: [number, number];
  /** The column the Tab key reaches, when it is in this line. */
  focused: number | null;
  actions: TableActions;
  onAdd: (name: string) => Promise<void>;
  similar: SimilarSearch | undefined;
  onClose: (goBack: boolean) => void;
}

export function Line(props: LineProps) {
  const { line, columns, group, moves, focused, actions } = props;
  // Below the header, which is the first one.
  const index = line.index + 2;
  const place = {
    role: 'row',
    'aria-rowindex': index,
    'data-line': line.key,
    style: { top: line.top, height: line.height },
  };
  switch (line.type) {
    case 'row':
      return (
        <TableRow
          row={line.row}
          columns={columns}
          opens={props.opens}
          highlights={props.highlights}
          line={line.key}
          top={line.top}
          index={index}
          selected={props.selected.has(line.row.id)}
          movable={moves.manual || moves.group || moves.sub}
          focused={focused}
          grouped={group !== null}
          first={props.shown[0]}
          last={props.shown[1]}
          actions={actions}
        />
      );
    case 'pending':
      return <PendingRow columns={columns} top={line.top} grouped={group !== null} />;
    case 'heading': {
      const field = line.sub ? props.subgroup : group;
      return field ? (
        <div
          {...place}
          className={cn('absolute left-0 flex w-full items-end', !line.sub && 'pl-3')}
        >
          {line.sub ? <Gutter /> : null}
          <GroupHeading
            place={line}
            field={field}
            open={line.open}
            focused={focused}
            changes={props.regroups && (line.sub ? moves.sub : moves.group)}
            actions={actions}
          />
        </div>
      ) : null;
    }
    case 'draft':
      return (
        <div {...place} className="absolute left-0 z-3 flex w-(--total)">
          <Gutter />
          <NewRow
            label={props.nameLabel}
            columns={columns.length}
            onAdd={props.onAdd}
            similar={props.similar}
            onClose={props.onClose}
          />
        </div>
      );
    case 'summary':
      return (
        <div {...place} className="absolute left-0 flex w-(--total)">
          <Gutter />
          <SummaryCells
            columns={columns}
            summaries={props.summaries}
            texts={(line.sub ?? line.group).summaries}
            inner={line.sub !== null}
          />
        </div>
      );
    case 'end':
      return line.sub ? (
        <div style={place.style} className="absolute left-0 w-full">
          <Gutter />
        </div>
      ) : null;
  }
}
