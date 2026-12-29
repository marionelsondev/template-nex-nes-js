'use client';

import { colorVar } from '@app/ui-tokens';
import { ChartPie } from 'lucide-react';
import { useState } from 'react';
import type { Insights } from '@/mock/insights';
import { formatPercent } from './format';
import { BlockEmpty, InsightsBlock } from './insights-block';

const COLORS = ['coral', 'plum', 'primary', 'greenDark', 'lime', 'inkSoft'] as const;

function Distribution({ rows, total }: Insights['cancellations']) {
  const [chosen, setChosen] = useState<string | null>(null);
  const active = rows.find(({ name }) => name === chosen);
  const parts = rows.map((row, index) => {
    const color = colorVar(COLORS[index % COLORS.length]!);
    const paint = active && active !== row ? colorVar('surfaceSunken') : color;
    // From the counts: rounded percentages would leave a gap in the circle.
    const angle = (count: number) => `${(count / total) * 360}deg`;
    return {
      row,
      color,
      stop: `${paint} ${angle(row.before)} ${angle(row.before + row.count)}`,
    };
  });
  return (
    <div className="@container/reasons flex flex-1 flex-col justify-center">
      <div className="grid grid-cols-1 items-center gap-4 py-1 @sm/reasons:grid-cols-[min(36%,168px)_1fr] @sm/reasons:gap-5">
        <div
          aria-hidden="true"
          className="mx-auto flex aspect-square w-36 max-w-full items-center justify-center rounded-full @sm/reasons:w-full"
          style={{ background: `conic-gradient(${parts.map(({ stop }) => stop).join(',')})` }}
        >
          <div className="bg-card flex aspect-square w-[74%] flex-col items-center justify-center rounded-full tabular-nums">
            <strong className="text-[25px] leading-tight font-semibold tracking-tight">
              {active ? formatPercent(active.percent) : total}
            </strong>
            <span className="text-muted-foreground text-caption max-w-[85%] truncate">
              {active ? active.name : 'Cancelados'}
            </span>
          </div>
        </div>
        <ul className="max-h-60 min-w-0 space-y-1 overflow-y-auto">
          {parts.map(({ row, color }) => (
            <li key={row.name}>
              <button
                type="button"
                aria-pressed={active === row}
                title={`Destacar ${row.name}`}
                onClick={() => setChosen(active === row ? null : row.name)}
                className="text-body hover:bg-selection aria-pressed:bg-selection focus-visible:ring-primary grid w-full grid-cols-[auto_minmax(0,1fr)_auto_auto_5ch] items-center gap-2 rounded-md px-1.5 py-2 text-left tabular-nums focus-visible:ring-2 focus-visible:ring-inset"
              >
                <span
                  aria-hidden="true"
                  className="size-2.5 rounded-[3px]"
                  style={{ backgroundColor: color }}
                />
                <span className="[overflow-wrap:anywhere]">{row.name}</span>
                <strong className="text-right font-semibold">{row.count}</strong>
                <span aria-hidden="true" className="text-muted-foreground">
                  ·
                </span>
                <span className="text-muted-foreground text-right">
                  {formatPercent(row.percent)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function CancellationsBlock({ data }: { data: Insights['cancellations'] }) {
  return (
    <InsightsBlock icon={ChartPie} title="Motivos de cancelamento">
      {data.total === 0 ? (
        <BlockEmpty>Nenhum projeto cancelado no período.</BlockEmpty>
      ) : (
        <>
          <p className="text-small text-muted-foreground">
            {data.total} {data.total === 1 ? 'projeto cancelado' : 'projetos cancelados'} no período
          </p>
          <Distribution {...data} />
        </>
      )}
    </InsightsBlock>
  );
}
