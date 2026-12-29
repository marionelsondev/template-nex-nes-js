import { useId, type ComponentType, type ReactNode, type SVGProps } from 'react';
import { cn } from '@/lib/utils';

interface SettingsGroupProps {
  title: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  /** `danger`: what is in the group cannot be undone. */
  tone?: 'danger';
  children: ReactNode;
  actions?: ReactNode;
  padded?: boolean;
  bodyClassName?: string;
}

/**
 * Title layer and internal panel shared by the configuration pages. On the telephone it is not a
 * card: its lines go from one edge of the screen to the other.
 */
export function SettingsGroup({
  title,
  icon: Icon,
  tone,
  actions,
  children,
  padded = true,
  bodyClassName,
}: SettingsGroupProps) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      data-slot="settings-group"
      className={cn(
        'min-w-0 space-y-2 rounded-2xl border border-transparent px-2 pb-2 phone:space-y-0 phone:rounded-none phone:bg-transparent phone:px-0',
        tone === 'danger' ? 'bg-state-error-bg' : 'bg-surface-subtle',
      )}
    >
      <header
        className={cn(
          'flex flex-wrap items-center justify-between gap-2 pl-2 phone:min-h-11 phone:py-1 phone:pr-2 phone:pl-4',
          actions ? 'pt-2' : 'pt-3 pr-2 pb-1',
        )}
      >
        <h2
          id={id}
          className={cn(
            'flex items-center gap-2 text-sm font-medium',
            tone === 'danger' ? 'text-state-error' : 'text-ink-tertiary',
          )}
        >
          <Icon aria-hidden="true" className="size-4 shrink-0" />
          {title}
        </h2>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </header>
      <div
        data-slot="settings-body"
        className={cn(
          'bg-card phone:border-line min-w-0 rounded-xl border border-transparent phone:rounded-none phone:border-x-0 phone:bg-transparent',
          padded && 'p-5 phone:px-4 phone:py-3',
          bodyClassName,
        )}
      >
        {children}
      </div>
    </section>
  );
}
