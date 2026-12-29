import type { LucideIcon } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface EmptyStateProps extends Omit<ComponentProps<'div'>, 'title'> {
  /** Lucide's icon, shown in a circle. */
  icon: LucideIcon;
  /** Short title, phrase box. */
  title: string;
  /** Support text: what happened or what to do. */
  children?: ReactNode;
  /** Optional action (one button). */
  action?: ReactNode;
  /** Title level (2 or 3), as per the place on the page. Pattern: 2. */
  headingLevel?: 2 | 3;
}

/** Empty state: icon, title, text and optional action, centralized. */
export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
  headingLevel = 2,
  className,
  ...props
}: EmptyStateProps) {
  const Heading = headingLevel === 3 ? 'h3' : 'h2';

  return (
    <div
      data-slot="empty-state"
      className={cn('flex flex-col items-center gap-2 px-6 py-14 text-center', className)}
      {...props}
    >
      <span
        aria-hidden="true"
        className="bg-surface-subtle text-ink-tertiary flex size-8 items-center justify-center rounded-full"
      >
        <Icon className="size-4" />
      </span>
      <Heading className="text-[16px] leading-[22px] font-medium">{title}</Heading>
      {children ? (
        <p className="text-ink-tertiary max-w-72 text-[13px] leading-[18px] text-balance">
          {children}
        </p>
      ) : null}
      {action ? <div className="mt-1 flex flex-wrap justify-center gap-2">{action}</div> : null}
    </div>
  );
}
