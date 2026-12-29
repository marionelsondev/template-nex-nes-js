import { cn } from '@/lib/utils';
import type { FieldSummary } from '../fields';
import type { ListColumn, TableView } from './columns';
import { summaryNames } from './labels';
import { NAME_COLUMN } from './use-grid-focus';
import { columnWidth } from './use-widths';

/** What a column calculates: the result and the short name of the calculation. */
export function SummaryText({
  summary,
  text,
}: {
  summary: FieldSummary;
  text: string | undefined;
}) {
  return (
    <>
      <span className="text-ink-tertiary truncate font-semibold tabular-nums">{text ?? '...'}</span>
      <span className="text-ink shrink-0 font-semibold uppercase">
        {summaryNames[summary].short}
      </span>
    </>
  );
}

/** The last line of a group: what its own records add up to. */
export function SummaryCells({
  columns,
  summaries,
  texts = {},
  inner,
}: {
  columns: ListColumn[];
  summaries: TableView['summaries'];
  texts: Record<string, string> | undefined;
  /** Of a subgroup, which has another background. */
  inner: boolean;
}) {
  const pinned = cn('sticky z-2 h-full', inner ? 'bg-surface-sunken' : 'bg-surface-subtle');
  return (
    <>
      <div className={cn(pinned, 'left-(--gutter) w-(--select) shrink-0')} />
      {columns.map(({ key, label }, index) => {
        const summary = summaries[key];
        return (
          <div
            key={key}
            role="gridcell"
            aria-colindex={index + 2}
            aria-label={
              summary
                ? `${label}, ${summaryNames[summary].name}: ${texts[key] ?? '...'}`
                : undefined
            }
            style={{ width: columnWidth(index + 1) }}
            className={cn(
              'flex shrink-0 items-center justify-between gap-2 px-2.5 text-[10px]',
              index + 1 === NAME_COLUMN && [pinned, 'left-(--pinned)'],
            )}
          >
            {summary ? <SummaryText summary={summary} text={texts[key]} /> : null}
          </div>
        );
      })}
    </>
  );
}
