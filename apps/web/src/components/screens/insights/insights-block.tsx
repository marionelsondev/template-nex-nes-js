import { ChartNoAxesColumn, type LucideIcon } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** A part of the panel: `metric` is a number, `panel` a table, a list or a chart. */
export function InsightsBlock({
  title,
  variant = 'panel',
  icon: Icon,
  action,
  children,
}: {
  title: string;
  variant?: 'metric' | 'panel';
  icon?: LucideIcon;
  action?: ReactNode;
  children: ReactNode;
}) {
  const titleId = useId();
  const metric = variant === 'metric';
  return (
    <section
      aria-labelledby={titleId}
      data-slot="insights-block"
      className={cn('bg-card flex min-w-0 flex-col px-5 py-4', metric ? 'gap-1.5' : 'gap-3')}
    >
      <div
        className={cn('flex flex-wrap items-center justify-between gap-2', !metric && 'min-h-8')}
      >
        <h2
          id={titleId}
          className={cn(
            'flex items-center gap-2',
            metric
              ? 'text-muted-foreground text-body font-normal'
              : 'text-ink text-[13px] font-semibold',
          )}
        >
          {Icon ? <Icon aria-hidden="true" className="text-ink-muted size-4 shrink-0" /> : null}
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function BlockEmpty({ children }: { children: ReactNode }) {
  return (
    <p className="text-body text-muted-foreground flex min-h-32 flex-1 flex-col items-center justify-center gap-2 py-5 text-center">
      <span
        aria-hidden="true"
        className="bg-surface-subtle text-ink-tertiary grid size-8 place-items-center rounded-full"
      >
        <ChartNoAxesColumn className="size-4" />
      </span>
      {children}
    </p>
  );
}
