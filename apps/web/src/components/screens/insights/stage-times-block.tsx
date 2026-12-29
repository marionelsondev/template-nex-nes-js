import { Timer, TriangleAlert } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import type { Insights, StageTimeRow } from '@/mock/insights';
import { formatDays } from './format';
import { InsightsBlock } from './insights-block';

function DurationChart({ row, longest }: { row: StageTimeRow; longest: number }) {
  const scale = (days: number) => `${(days / longest) * 100}%`;
  if (row.averageDays === null || row.medianDays === null)
    return <div aria-hidden="true" className="border-line-normal border-t border-dashed" />;
  return (
    <div aria-hidden="true" className="bg-surface-sunken relative mx-1 h-3 rounded-sm">
      <div
        className={cn('h-full rounded-sm', row.isOverLimit ? 'bg-state-error/80' : 'bg-primary/80')}
        style={{ width: scale(row.averageDays) }}
      />
      {row.limitDays !== null ? (
        <div
          className="border-ink-muted absolute -top-1 h-5 border-l border-dashed"
          style={{ left: scale(row.limitDays) }}
        />
      ) : null}
      <div
        className="bg-ink ring-card absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2"
        style={{ left: scale(row.medianDays) }}
      />
    </div>
  );
}

function Situation({ row }: { row: StageTimeRow }) {
  const limit = row.limitDays === null ? '' : ` (${row.limitDays} dias)`;
  if (row.isOverLimit)
    return (
      <span className="text-state-error text-small inline-flex items-center gap-1.5 font-semibold">
        <TriangleAlert aria-hidden="true" className="size-4" />
        Acima do limite
        <span className="font-normal">{limit}</span>
      </span>
    );
  return (
    <span className="text-small text-muted-foreground">
      {row.passages === 0
        ? 'Sem passagens no período'
        : limit
          ? `Dentro do limite${limit}`
          : 'Sem limite'}
    </span>
  );
}

const legend = [
  { label: 'Média', mark: 'bg-primary h-2 w-4 rounded-sm' },
  { label: 'Mediana', mark: 'bg-ink size-2 rounded-full' },
  { label: 'Limite', mark: 'border-ink-muted h-3 border-l border-dashed' },
];

export function StageTimesBlock({ data: { rows, longestDays } }: { data: Insights['stageTimes'] }) {
  return (
    <InsightsBlock
      icon={Timer}
      title="Tempo em cada etapa"
      action={
        <div className="text-small text-muted-foreground flex flex-wrap items-center gap-4">
          {legend.map(({ label, mark }) => (
            <span key={label} className="flex items-center gap-2">
              <i aria-hidden="true" className={mark} />
              {label}
            </span>
          ))}
        </div>
      }
    >
      <div className="-mx-4">
        <Table className="text-body [&_tr]:border-line [&_td]:h-11 [&_td]:border-r-0 [&_th]:border-r-0">
          <caption className="text-muted-foreground text-caption px-4 pt-3 text-left">
            Média e mediana das passagens encerradas no período.
          </caption>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-4">Etapa</TableHead>
              <TableHead className="text-right">Média</TableHead>
              <TableHead className="text-right">Mediana</TableHead>
              <TableHead className="text-right">Passagens</TableHead>
              <TableHead className="w-[40%] min-w-40 text-center">Tempo</TableHead>
              <TableHead className="pr-4">Situação</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow
                key={row.id}
                className={cn(
                  row.isOverLimit && 'bg-state-overdue-bg/40 hover:bg-state-overdue-bg/70',
                )}
              >
                <TableCell className="max-w-60 min-w-28 pl-4 [overflow-wrap:anywhere] whitespace-normal">
                  {row.name}
                </TableCell>
                <TableCell
                  className={cn(
                    'text-right font-semibold tabular-nums',
                    row.isOverLimit && 'text-state-error',
                  )}
                >
                  {formatDays(row.averageDays)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatDays(row.medianDays)}
                </TableCell>
                <TableCell className="text-right tabular-nums">{row.passages}</TableCell>
                <TableCell>
                  <DurationChart row={row} longest={longestDays} />
                </TableCell>
                <TableCell className="pr-4">
                  <Situation row={row} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </InsightsBlock>
  );
}
