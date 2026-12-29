import {
  FileText,
  LayoutGrid,
  Mail,
  Phone,
  SquareCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { TaskPriority, TaskType } from '@/mock/tasks';

export const priorityNames: Record<TaskPriority, string> = {
  none: 'Sem prioridade',
  urgent: 'Urgente',
  high: 'Alta',
  medium: 'Média',
  low: 'Baixa',
};

const types: Record<TaskType, { name: string; icon: LucideIcon }> = {
  call: { name: 'Ligação', icon: Phone },
  mail: { name: 'E-mail', icon: Mail },
  meeting: { name: 'Reunião', icon: Users },
  document: { name: 'Documento', icon: FileText },
  review: { name: 'Revisão', icon: SquareCheck },
};
export const typeNames = Object.fromEntries(
  Object.entries(types).map(([id, { name }]) => [id, name]),
) as Record<TaskType, string>;

export function TaskTypeGlyph({ type, className }: { type: TaskType | null; className?: string }) {
  const Icon = type ? types[type].icon : LayoutGrid;
  return <Icon aria-hidden="true" className={cn('size-4 shrink-0', className)} />;
}

export function PriorityIcon({ priority }: { priority: TaskPriority }) {
  if (priority === 'urgent')
    return (
      <span aria-hidden className="inline-grid size-4 shrink-0 place-items-center">
        <span className="bg-ink-soft text-elevated grid size-[13.5px] place-items-center rounded-xs text-[10px] leading-none font-bold">
          !
        </span>
      </span>
    );
  const count = { none: 0, high: 3, medium: 2, low: 1 }[priority];
  return (
    <span
      aria-hidden
      className="text-ink-soft inline-flex size-4 shrink-0 items-end justify-center gap-px pb-[1.4px]"
    >
      {[5.3, 8, 10.6].map((height, i) => (
        <span
          key={height}
          className={cn('w-[3px] bg-current', i >= count && 'opacity-[.06]')}
          style={{ height }}
        />
      ))}
    </span>
  );
}
