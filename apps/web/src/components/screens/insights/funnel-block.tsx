import { Funnel } from 'lucide-react';
import { colorVar } from '@app/ui-tokens';
import { cn } from '@/lib/utils';
import type { FunnelStep } from '@/mock/insights';
import { formatPercent } from './format';
import { BlockEmpty, InsightsBlock } from './insights-block';

// The outline is only the sequence. The fill follows the share of the entries that got there.
function StageSlice({ step, index, size }: { step: FunnelStep; index: number; size: number }) {
  const inset = (edge: number) => `${(36 * edge) / size}%`;
  const top = inset(index);
  const bottom = inset(index + 1);
  const share = step.percentOfEntries ?? 0;
  const tone = colorVar(step.id === 'done' ? 'greenDark' : 'plum');
  const intensity = step.count === 0 ? 12 : share >= 50 ? 60 + share * 0.36 : 38 + share * 0.4;
  return (
    <div className="relative flex items-center justify-center self-stretch">
      <div
        aria-hidden="true"
        className="absolute inset-0 transition-[filter] group-hover:brightness-110"
        style={{
          clipPath: `polygon(${top} 0, calc(100% - ${top}) 0, calc(100% - ${bottom}) 100%, ${bottom} 100%)`,
          backgroundColor: `color-mix(in srgb, ${tone} ${intensity}%, ${colorVar('surfaceSunken')})`,
        }}
      />
      <strong
        className={cn(
          'text-body relative text-center font-semibold',
          step.count === 0 ? 'text-ink-muted' : share >= 50 ? 'text-surface-canvas' : 'text-ink',
        )}
      >
        {step.count}
      </strong>
    </div>
  );
}

const grid =
  'grid grid-cols-[40%_minmax(0,1fr)_4rem_4.75rem] items-center gap-x-2 @max-[450px]/stages:grid-cols-[35%_minmax(0,1fr)_3.3rem_3.75rem] @max-[450px]/stages:gap-x-1.5 @max-[340px]/stages:grid-cols-[37%_minmax(0,1fr)]';

export function FunnelBlock({ steps }: { steps: FunnelStep[] }) {
  return (
    <InsightsBlock icon={Funnel} title="Conversão por etapa">
      {!steps[0]?.count ? (
        <BlockEmpty>Nenhuma entrada no período.</BlockEmpty>
      ) : (
        <div className="@container/stages min-w-0 flex-1">
          <div
            aria-hidden="true"
            className={cn(grid, 'text-caption text-muted-foreground mb-2 text-right text-balance')}
          >
            <span className="text-center">Número</span>
            <span className="text-left">Etapa</span>
            <span className="@max-[340px]/stages:hidden">Das entradas</span>
            <span className="@max-[340px]/stages:hidden">Da etapa anterior</span>
          </div>
          <ol className="grid auto-rows-[minmax(44px,1fr)] gap-0.5 tabular-nums">
            {steps.map((step, index) => {
              const ofEntries = `${formatPercent(step.percentOfEntries)} das entradas`;
              const ofPrevious = index
                ? `${formatPercent(step.percentOfPrevious)} do passo anterior`
                : undefined;
              return (
                <li key={step.id} className={cn(grid, 'group hover:bg-selection/60 rounded-md')}>
                  <StageSlice step={step} index={index} size={steps.length} />
                  <div className="min-w-0 py-0.5">
                    <span
                      className={cn(
                        'text-body line-clamp-2 leading-tight [overflow-wrap:anywhere]',
                        step.id === 'done' && 'text-green-dark font-semibold',
                      )}
                    >
                      {step.label}
                    </span>
                    <span className="text-caption text-muted-foreground block @min-[340px]/stages:sr-only">
                      {ofEntries}
                    </span>
                    {ofPrevious ? (
                      <span className="text-caption text-muted-foreground block @min-[340px]/stages:sr-only">
                        {ofPrevious}
                      </span>
                    ) : null}
                  </div>
                  <span
                    aria-hidden="true"
                    title={ofEntries}
                    className="text-right @max-[340px]/stages:hidden"
                  >
                    {formatPercent(step.percentOfEntries)}
                  </span>
                  <span
                    aria-hidden="true"
                    title={ofPrevious}
                    className="text-muted-foreground text-right @max-[340px]/stages:hidden"
                  >
                    {formatPercent(step.percentOfPrevious)}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </InsightsBlock>
  );
}
