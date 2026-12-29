'use client';

import { useMemo, useState } from 'react';
import { usePageTrail } from '@/components/layout/page-trail';
import { readInsights, type InsightsFilters } from '@/mock/insights';
import { CancellationsBlock } from './cancellations-block';
import { DeliveriesBlock } from './deliveries-block';
import { FunnelBlock } from './funnel-block';
import { InsightsFilterBar } from './insights-filters';
import { MetricBlocks } from './metric-blocks';
import { OriginsBlock } from './origins-block';
import { StageTimesBlock } from './stage-times-block';

export function InsightsScreen({ today }: { today: string }) {
  usePageTrail([{ label: 'Insights' }]);
  const [filters, setFilters] = useState<InsightsFilters>({
    period: 'last_30_days',
    from: '',
    to: '',
    ownerId: null,
  });
  const data = useMemo(() => readInsights(filters, today), [filters, today]);
  return (
    <div className="quiet-lines bg-surface-subtle @container/insights flex h-full min-h-72 flex-col rounded-xl p-1">
      <header className="flex min-h-11 shrink-0 flex-wrap items-center gap-1.5 px-0.5 pt-1 pb-1.5">
        <h1 className="sr-only">Insights</h1>
        <InsightsFilterBar
          filters={filters}
          shown={data.period}
          today={today}
          onChange={(next) => setFilters((now) => ({ ...now, ...next }))}
        />
      </header>
      <div className="bg-card relative min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-xl pb-2">
        <div className="border-line bg-line grid grid-cols-1 gap-px border-b @min-[576px]/insights:grid-cols-2 @min-[980px]/insights:grid-cols-[1.2fr_1fr_1fr_1.1fr]">
          <MetricBlocks data={data} />
        </div>
        <div className="border-line bg-line grid grid-cols-1 gap-px border-b @min-[980px]/insights:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <DeliveriesBlock deliveries={data.deliveries} />
          <FunnelBlock steps={data.funnel} />
          <OriginsBlock origins={data.origins} />
          <CancellationsBlock data={data.cancellations} />
        </div>
        <StageTimesBlock data={data.stageTimes} />
      </div>
    </div>
  );
}
