import type { StateName } from '@app/ui-tokens';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

// Extensive written classes: Tailwind only generates what you find in the source code.
const STATE_CLASS: Record<StateName, string> = {
  overdue: 'bg-state-overdue-bg text-state-overdue',
  today: 'bg-state-today-bg text-state-today',
  future: 'bg-state-future-bg text-state-future',
  noTask: 'bg-state-no-task-bg text-state-no-task',
  won: 'bg-state-won-bg text-state-won',
  lost: 'bg-state-lost-bg text-state-lost',
  error: 'bg-state-error-bg text-state-error',
};

const STATE_LABEL: Record<StateName, string> = {
  overdue: 'Atrasado',
  today: 'Hoje',
  future: 'Próximo',
  noTask: 'Sem tarefa',
  won: 'Concluído',
  lost: 'Cancelado',
  error: 'Erro',
};

interface StateBadgeProps extends Omit<ComponentProps<'span'>, 'children'> {
  /** State to show. Who uses it decides it; the badge only displays it. */
  state: StateName;
  /** Without it, use the standard state label ("Atrasado", "Hoje"...). */
  label?: string;
}

/** State badge, with the colors of the state tokens. */
export function StateBadge({ state, label, className, ...props }: StateBadgeProps) {
  return (
    <span
      data-slot="state-badge"
      data-state={state}
      className={cn(
        'text-caption rounded-pill inline-flex h-6 items-center px-2.5 font-semibold whitespace-nowrap',
        STATE_CLASS[state],
        className,
      )}
      {...props}
    >
      {label ?? STATE_LABEL[state]}
    </span>
  );
}
