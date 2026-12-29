import { PanelRight } from 'lucide-react';
import { NameAvatar } from '@/components/base/name-avatar';
import { RecordLink } from '@/components/base/record-link';
import { cn } from '@/lib/utils';
import { FieldCell, type RecordField, type RecordRow } from '../fields';
import { HighlightDots, type Highlight } from './highlight-dots';
import type { TableActions } from './types';
import { NAME_COLUMN } from './use-grid-focus';

/**
 * The name is a link to the record, and the rest of the cell edits it, as in the other columns. The
 * keyboard edits with Enter and opens the record with Ctrl and Enter.
 */
export function NameCell({
  field,
  row,
  line,
  highlights,
  opens,
  focusable,
  actions,
}: {
  field: RecordField;
  row: RecordRow;
  line: string;
  highlights: readonly Highlight[] | undefined;
  /** It can be shown beside the table. */
  opens: boolean;
  focusable: boolean;
  actions: TableActions;
}) {
  const name = 'pointer-events-auto truncate outline-none pointer-coarse:leading-10';
  return (
    <div className="group/name relative size-full">
      <div className="size-full [&_[data-slot=field-value]]:pl-6 [&_[data-slot=field-value]]:font-medium [&_[data-slot=field-value]]:opacity-0">
        <FieldCell
          field={field}
          row={row}
          place="table"
          onSave={(changed, value) => actions.onSave(row, changed, value)}
          onExit={(to) => actions.leave(line, NAME_COLUMN, to)}
          trigger={{ tabIndex: focusable ? 0 : -1, 'data-column': NAME_COLUMN }}
        />
      </div>
      <div className="text-ink pointer-events-none absolute inset-0 flex items-center gap-2 pr-3 pl-2.5 text-[13px] font-medium">
        <NameAvatar name={row.picture ?? row.name} className="size-4 rounded-[40%] text-[8px]" />
        {row.href ? (
          <RecordLink href={row.href} tabIndex={-1} title={row.name} data-open="" className={name}>
            {row.name}
          </RecordLink>
        ) : opens ? (
          <button
            type="button"
            tabIndex={-1}
            title={row.name}
            data-open=""
            onClick={() => actions.onOpen(row)}
            className={name}
          >
            {row.name}
          </button>
        ) : (
          <span className="truncate">{row.name}</span>
        )}
        <span
          className={cn(
            'text-ink-soft ml-auto flex shrink-0 items-center gap-1.5 text-xs [&_svg]:size-3.5',
            opens && 'group-hover/name:hidden',
          )}
        >
          {row.badge}
          <HighlightDots row={row} highlights={highlights} place="table" />
        </span>
        {opens ? (
          <button
            type="button"
            tabIndex={-1}
            aria-label={`Abrir ${row.name} ao lado`}
            onClick={() => actions.onOpen(row)}
            className="bg-surface border-line text-ink-soft hover:text-ink pointer-events-auto ml-auto pointer-coarse:ml-0 hidden size-7 shrink-0 place-items-center rounded-sm border shadow-xs group-hover/name:grid pointer-coarse:grid"
          >
            <PanelRight aria-hidden="true" className="size-4" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
