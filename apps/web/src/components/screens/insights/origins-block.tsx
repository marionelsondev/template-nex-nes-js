'use client';

import { ArrowDown, ArrowUp, ArrowUpDown, ChartNoAxesCombined } from 'lucide-react';
import { useState } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { Insights } from '@/mock/insights';
import { formatPercent } from './format';
import { BlockEmpty, InsightsBlock } from './insights-block';

const headers = [
  { key: 'entries', name: 'Entradas' },
  { key: 'done', name: 'Concluídos' },
  { key: 'ratePercent', name: 'Conversão' },
] as const;
interface Sort {
  field: (typeof headers)[number]['key'];
  direction: 'ascending' | 'descending';
}
const icons = { ascending: ArrowUp, descending: ArrowDown, none: ArrowUpDown };

function Share({ width, color }: { width: string; color: string }) {
  return (
    <div aria-hidden="true" className="bg-surface-sunken h-2 overflow-hidden rounded-sm">
      <div className={`h-full rounded-sm ${color}`} style={{ width }} />
    </div>
  );
}

export function OriginsBlock({ origins: { rows, mostEntries } }: { origins: Insights['origins'] }) {
  const [sort, setSort] = useState<Sort | null>(null);
  const sorted = sort
    ? [...rows].sort(
        (a, b) =>
          ((a[sort.field] ?? 0) - (b[sort.field] ?? 0)) * (sort.direction === 'ascending' ? 1 : -1),
      )
    : rows;
  return (
    <InsightsBlock icon={ChartNoAxesCombined} title="Conversão por origem">
      {rows.length === 0 ? (
        <BlockEmpty>Nenhuma entrada no período.</BlockEmpty>
      ) : (
        <div className="@container/sources max-h-80 min-w-0 overflow-auto">
          <Table className="text-body [&_tr]:border-line [&_td]:h-11 [&_td]:border-r-0 [&_th]:border-r-0">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-0">Origem</TableHead>
                {headers.map(({ key, name }) => {
                  const direction = sort?.field === key ? sort.direction : 'none';
                  const Icon = icons[direction];
                  return (
                    <TableHead key={key} className="text-right last:pr-0" aria-sort={direction}>
                      <button
                        type="button"
                        className="hover:text-ink focus-visible:ring-primary inline-flex items-center gap-1 rounded py-1 focus-visible:ring-2"
                        onClick={() =>
                          setSort({
                            field: key,
                            direction: direction === 'descending' ? 'ascending' : 'descending',
                          })
                        }
                      >
                        {name}
                        <Icon className="size-3" aria-hidden="true" />
                      </button>
                    </TableHead>
                  );
                })}
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.map((row) => (
                <TableRow key={row.name}>
                  <TableCell className="max-w-60 min-w-22 pl-0 [overflow-wrap:anywhere] whitespace-normal">
                    {row.name}
                  </TableCell>
                  <TableCell className="text-right tabular-nums @md/sources:w-[30%]">
                    <div className="flex items-center justify-end gap-2">
                      <div className="hidden min-w-10 flex-1 @md/sources:block">
                        <Share
                          width={`${(row.entries / mostEntries) * 100}%`}
                          color="bg-primary/80"
                        />
                      </div>
                      <span className="min-w-[3ch]">{row.entries}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{row.done}</TableCell>
                  <TableCell className="w-[30%] pr-0 text-right tabular-nums">
                    <div className="flex items-center justify-end gap-2">
                      <div className="min-w-9 flex-1">
                        <Share width={`${row.ratePercent ?? 0}%`} color="bg-green-dark" />
                      </div>
                      <span className="min-w-[6ch] font-semibold">
                        {formatPercent(row.ratePercent)}
                      </span>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </InsightsBlock>
  );
}
