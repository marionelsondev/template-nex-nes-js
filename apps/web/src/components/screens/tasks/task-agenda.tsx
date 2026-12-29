'use client';

import { CalendarX2, ChevronDown, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { MockTask } from '@/mock/tasks';
import { addDays, dayAndMonth, longDay, shortDay } from '../days';
import { dayName, groupTasks, monthName } from './task-groups';
import { TaskRow, type TaskRowActions } from './task-row';
import type { TaskPhase } from './use-task-check';

const heading =
  'flex w-full items-center gap-2.5 rounded-lg px-2 pt-[7.4px] pb-[8.6px] text-[13px] leading-[18.2px] font-semibold';

/** A block of the page: what is late, what has no date, or a month. */
function TaskSection({
  title,
  count,
  tone,
  folds,
  children,
}: {
  title: string;
  count: number;
  tone?: 'late' | 'loose';
  /** With it, the whole title opens and closes the block, which starts like this. */
  folds?: 'open' | 'closed';
  children: ReactNode;
}) {
  const [open, setOpen] = useState(folds !== 'closed');
  const late = tone === 'late';
  const text = (
    <>
      <span className="flex min-w-0 items-center gap-2">
        {tone === 'loose' && <CalendarX2 aria-hidden className="text-ink-tertiary size-4" />}
        {title}
      </span>
      {count ? (
        <span className={cn('font-normal', late ? 'opacity-50' : 'text-ink-tertiary ml-0.5')}>
          {count}
        </span>
      ) : null}
    </>
  );
  return (
    <section aria-label={title} className="bg-surface rounded-lg p-3">
      <h2 className={folds ? undefined : heading}>
        {folds ? (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className={cn(
              heading,
              'focus-visible:ring-ring text-left transition-colors duration-200 outline-none focus-visible:ring-2 focus-visible:ring-inset',
              late ? 'text-danger hover:bg-state-error-bg' : 'hover:bg-hover',
            )}
          >
            {text}
            <ChevronDown
              aria-hidden
              className={cn(
                'ml-auto size-4 shrink-0 transition-transform duration-200 motion-reduce:transition-none',
                !late && 'text-ink-tertiary',
                open && 'rotate-180',
              )}
            />
          </button>
        ) : (
          text
        )}
      </h2>
      {open && children}
    </section>
  );
}

/** The tasks under their blocks: what is late, what has no date, the days near and the months. */
export function TaskAgenda({
  tasks,
  today,
  owner,
  phases,
  actions,
  onAdd,
  onDeleteOld,
}: {
  tasks: readonly MockTask[];
  today: string;
  /** The lines say who each task is for. */
  owner: boolean;
  phases: Readonly<Record<string, TaskPhase>>;
  actions: TaskRowActions;
  /** A new task on this day. */
  onAdd: (date: string) => void;
  onDeleteOld: () => void;
}) {
  const { overdue, loose, months } = useMemo(() => groupTasks(tasks, today), [tasks, today]);
  const rows = (items: readonly MockTask[], under?: 'day' | 'month') => (
    <ul>
      {items.map((task) => {
        const date = task.dueIn === null ? null : addDays(today, task.dueIn);
        const says = date && (under === 'month' ? dayAndMonth(date) : shortDay(date, today));
        return (
          <TaskRow
            key={task.id}
            task={task}
            phase={phases[task.id] ?? null}
            owner={owner}
            when={under === 'day' ? task.time : says}
            hint={
              date && under !== 'day'
                ? [longDay(date), task.time].filter(Boolean).join(', ')
                : undefined
            }
            actions={actions}
          />
        );
      })}
    </ul>
  );
  return (
    <div className="space-y-1">
      {overdue.length > 0 && (
        <TaskSection
          title="Atrasadas"
          count={overdue.flatMap(({ items }) => items).length}
          tone="late"
          folds="open"
        >
          {overdue.map(({ name, old, items }) => (
            <div key={name} className="mt-[7.3px] pb-2">
              <h3 className="text-danger flex items-center gap-2 px-1.5 py-1 text-[13px] leading-[18.2px] font-semibold">
                {name}
                {old && (
                  <button
                    type="button"
                    title="Excluir estas tarefas"
                    aria-label="Excluir estas tarefas"
                    onClick={onDeleteOld}
                    className="hover:bg-error-hover focus-visible:ring-ring -my-[.7px] grid size-8 place-items-center rounded-md transition-colors duration-100 outline-none focus-visible:ring-2"
                  >
                    <Trash2 aria-hidden className="text-trash size-[15px]" />
                  </button>
                )}
              </h3>
              <div className="mt-[5.4px]">{rows(items)}</div>
            </div>
          ))}
        </TaskSection>
      )}
      {loose.length > 0 && (
        <TaskSection title="Sem data" count={loose.length} tone="loose" folds="closed">
          <div className="mt-2 pb-2">{rows(loose)}</div>
        </TaskSection>
      )}
      {months.map(({ month, days, near }) => {
        const items = days.flatMap((day) => day.items);
        return (
          <TaskSection key={month} title={monthName(month)} count={items.length}>
            {near ? (
              days.map(({ date, items: ofDay }) => (
                <div key={date} className="mt-2 pb-3">
                  <h3 className="flex h-8 items-center gap-2 px-2 text-[13px] leading-[18.2px] font-semibold">
                    <time
                      dateTime={date}
                      className="grid size-4 shrink-0 place-items-center rounded-xs border-[1.33px] border-t-[4px] border-current text-[8px] leading-none font-bold tabular-nums"
                    >
                      {Number(date.slice(-2))}
                    </time>
                    <span className="mb-0.5">{dayName(date, today)}</span>
                    <button
                      type="button"
                      aria-label={`Adicionar tarefa em ${longDay(date)}`}
                      className="text-ink-tertiary hover:bg-active hover:text-ink grid size-6 place-items-center rounded-md"
                      onClick={() => onAdd(date)}
                    >
                      <Plus className="size-3.5" />
                    </button>
                  </h3>
                  <div className="mt-1">{rows(ofDay, 'day')}</div>
                </div>
              ))
            ) : (
              <div className="mt-2 pb-2">{rows(items, 'month')}</div>
            )}
          </TaskSection>
        );
      })}
    </div>
  );
}
