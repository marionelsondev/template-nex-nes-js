import { Calculator } from 'lucide-react';
import { memo, type ReactNode } from 'react';
import { DropdownMenu, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { summariesOf, type FieldSummary } from '../fields';
import { AddButton } from './add-button';
import type { ListColumn, TableView } from './columns';
import { summaryNames } from './labels';
import { SummaryText } from './summary-cells';
import { SummaryMenu } from './summary-menu';
import { lineColor } from './table-row';
import type { TableActions } from './types';
import { FOOT_LINE, NAME_COLUMN } from './use-grid-focus';
import { columnWidth } from './use-widths';

/** The result of a column, or, under the pointer, the way to ask for one. */
const Summary = memo(function Summary({
  column: { key, label, field },
  position,
  chosen,
  text,
  focusable,
  onSummary,
}: {
  column: ListColumn;
  position: number;
  chosen: FieldSummary | undefined;
  text: string | undefined;
  focusable: boolean;
  onSummary: TableActions['onSummary'];
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        data-column={position}
        tabIndex={focusable ? 0 : -1}
        aria-label={
          chosen
            ? `${label}, ${summaryNames[chosen].name}: ${text ?? '...'}`
            : `Adicionar resumo de ${label}`
        }
        className={cn(
          'focus-visible:ring-ring flex w-full items-center outline-none focus-visible:ring-2 focus-visible:ring-inset',
          chosen
            ? 'bg-surface-subtle border-line h-7 justify-between gap-2 rounded-b-lg border border-t-0 px-2.5 text-[10px]'
            : 'h-full px-2 opacity-0 transition-opacity duration-500 ease-out hover:opacity-100 focus-visible:opacity-100 data-open:opacity-100 pointer-coarse:opacity-100',
        )}
      >
        {chosen ? (
          <SummaryText summary={chosen} text={text} />
        ) : (
          <span className="bg-surface-subtle text-ink flex h-5 items-center gap-1 rounded-sm px-1.5 text-[10px] font-semibold whitespace-nowrap">
            <Calculator aria-hidden className="text-ink-tertiary size-3" />
            Adicionar resumo
          </span>
        )}
      </DropdownMenuTrigger>
      <SummaryMenu field={field} value={chosen} onChange={(summary) => onSummary(key, summary)} />
    </DropdownMenu>
  );
});

/** Drawn only when the columns or the results change. */
export const TableFoot = memo(function TableFoot({
  addLabel,
  columns,
  summaries,
  texts,
  grouped,
  focused,
  index,
  newRow,
  canAdd,
  actions,
}: {
  addLabel: string | undefined;
  columns: ListColumn[];
  summaries: TableView['summaries'];
  texts: Record<string, string>;
  grouped: boolean;
  focused: number | null;
  /** Its position in the whole table. */
  index: number;
  /** The blank row where a new record is typed, right above. */
  newRow: ReactNode;
  canAdd: boolean;
  actions: TableActions;
}) {
  const pinned = 'bg-surface sticky z-2 h-full shrink-0';
  const summed = columns.some(({ key }) => summaries[key]);
  // With nothing to say, it is only where a calculation is asked for.
  const blank = grouped && !summed;
  const lined = grouped && summed && ['border-r', lineColor];
  return (
    <div
      role="rowgroup"
      data-foot=""
      className={cn(
        'bg-surface w-full min-w-(--total)',
        !blank && ['sticky bottom-0 z-10 -mt-px border-t', lineColor],
      )}
    >
      {newRow ? (
        <div role="row" className="flex h-(--table-row) w-(--total)">
          {newRow}
        </div>
      ) : null}
      <div
        role="row"
        aria-rowindex={index}
        data-line={FOOT_LINE}
        className="flex h-[calc(var(--table-row)-1px)] w-(--total)"
      >
        <div className={cn(pinned, lined, 'left-0 w-(--pinned)')} />
        {columns.map((column, at) => {
          const position = at + 1;
          const name = position === NAME_COLUMN;
          const focusable = focused === position;
          const chosen = summaries[column.key];
          const adds = name && canAdd;
          const empty = !adds && !chosen && (name || !summariesOf(column.field).length);
          return (
            <div
              key={column.key}
              role="gridcell"
              aria-colindex={position + 1}
              // The arrows walk through the columns without a summary too.
              {...(empty && { 'data-column': position, tabIndex: focusable ? 0 : -1 })}
              style={{ width: columnWidth(position) }}
              className={cn(
                'focus-visible:ring-ring shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-inset',
                lined,
                name && [pinned, 'left-(--pinned) flex items-center'],
              )}
            >
              {name && grouped && summed ? (
                <span className="text-ink-soft shrink-0 px-2.5 text-[11px] leading-[15.4px] font-semibold">
                  Totais
                </span>
              ) : null}
              {adds ? (
                <AddButton
                  label={addLabel}
                  focusable={focusable}
                  onAdd={() => actions.startAdding(null)}
                />
              ) : empty ? null : (
                <Summary
                  column={column}
                  position={position}
                  chosen={chosen}
                  text={texts[column.key]}
                  focusable={focusable}
                  onSummary={actions.onSummary}
                />
              )}
            </div>
          );
        })}
      </div>
      {grouped ? null : <div className="h-1" />}
    </div>
  );
});
