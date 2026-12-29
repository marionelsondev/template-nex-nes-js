'use client';

import { ChartColumn, ChartSpline, Table2 } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import type { Insights } from '@/mock/insights';
import { formatMonth, formatRange, money } from './format';
import { BlockEmpty, InsightsBlock } from './insights-block';

// The chart library is large: it only comes with a chart to draw.
const DeliveriesChart = dynamic(() => import('./deliveries-chart'), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full" />,
});

const modes = [
  { value: 'amount', label: 'Valor', icon: ChartColumn },
  { value: 'count', label: 'Projetos', icon: ChartSpline },
  { value: 'table', label: 'Tabela', icon: Table2 },
] as const;
type Mode = (typeof modes)[number]['value'];

function ModePicker({ mode, onChange }: { mode: Mode; onChange: (mode: Mode) => void }) {
  return (
    <div
      role="group"
      aria-label="Visualização das entregas"
      className="bg-surface-sunken flex max-w-full rounded-lg p-0.5"
    >
      {modes.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          aria-pressed={mode === value}
          onClick={() => onChange(value)}
          className={cn(
            'text-small focus-visible:ring-primary flex items-center gap-1.5 rounded-md px-2 py-1.5 transition-colors focus-visible:ring-2',
            mode === value ? 'bg-card text-ink' : 'text-ink-muted hover:text-ink',
          )}
        >
          <Icon className="size-3.5 shrink-0" aria-hidden="true" />
          {label}
        </button>
      ))}
    </div>
  );
}

export function DeliveriesBlock({ deliveries }: { deliveries: Insights['deliveries'] }) {
  const [mode, setMode] = useState<Mode>('amount');
  const byMonth = deliveries.groupBy === 'month';
  const unit = byMonth ? 'mês' : 'semana';
  const columns = deliveries.columns.map((column) => ({
    ...column,
    tick: byMonth
      ? formatMonth(column.from)
      : `${column.from.slice(8, 10)}/${column.from.slice(5, 7)}`,
    label: byMonth ? formatMonth(column.from) : formatRange(column),
  }));
  const title = `Entregas por ${unit}`;
  const empty = columns.every(({ count }) => count === 0);
  const shown =
    mode === 'count'
      ? { dot: 'bg-green-dark', text: 'Projetos concluídos' }
      : { dot: 'bg-primary', text: 'Orçamento entregue em BRL, por data de conclusão' };
  return (
    <InsightsBlock title={title} action={<ModePicker mode={mode} onChange={setMode} />}>
      {empty ? (
        <BlockEmpty>Nenhuma entrega no período.</BlockEmpty>
      ) : mode !== 'table' ? (
        <>
          <p className="text-small text-muted-foreground flex min-h-6 items-center gap-2">
            <span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full', shown.dot)} />
            {shown.text}
          </p>
          <div
            role="img"
            aria-label={`Gráfico: ${shown.text}, por ${unit}. Os valores estão na tabela a seguir.`}
            className="my-auto h-[238px] min-w-0"
          >
            <DeliveriesChart columns={columns} mode={mode} />
          </div>
        </>
      ) : null}
      <div className={mode === 'table' && !empty ? 'max-h-72 overflow-auto' : 'sr-only'}>
        <table className="text-body [&_thead]:text-muted-foreground [&_thead]:bg-card [&_tr]:border-line [&_tbody_tr]:hover:bg-selection w-full text-right tabular-nums [&_td]:px-2 [&_th]:px-2 [&_th]:font-normal [&_th:first-child]:text-left [&_thead]:sticky [&_thead]:top-0 [&_tr]:h-10 [&_tr]:border-b [&_tr:last-child]:border-0">
          <caption className="sr-only">{title}</caption>
          <thead>
            <tr>
              <th scope="col">{byMonth ? 'Mês' : 'Semana'}</th>
              <th scope="col">Orçamento entregue</th>
              <th scope="col">Projetos concluídos</th>
            </tr>
          </thead>
          <tbody>
            {columns.map((column) => (
              <tr key={column.from}>
                <th scope="row">{column.label}</th>
                <td>{money(column.cents)}</td>
                <td>{column.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </InsightsBlock>
  );
}
