'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useStable } from '@/lib/use-stable';
import { cn } from '@/lib/utils';
import { me } from '@/mock/people';
import { taskMemory, type MockTask } from '@/mock/tasks';
import { TaskRow } from '../tasks/task-row';
import { TaskWindow } from '../tasks/task-window';
import { useTaskCheck } from '../tasks/use-task-check';

/** In the panel of the home: what is late, of today and without a date. */
export function HomeTasks({ today }: { today: string }) {
  const all = taskMemory.use();
  const [editing, edit] = useState<string | null>(null);
  const { phases, toggle } = useTaskCheck();
  const actions = useStable({ open: ({ id }: MockTask) => edit(id), toggle });
  const mine = all.filter(({ ownerId }) => ownerId === me.id);
  const open = mine.filter(({ id, done }) => !done || phases[id]);
  const ofToday = mine.filter(({ dueIn }) => dueIn === 0);
  const groups = [
    {
      name: 'Atrasadas',
      items: open.filter(({ dueIn }) => dueIn !== null && dueIn < 0),
      late: true,
    },
    {
      name: 'Hoje',
      items: open.filter(({ dueIn }) => dueIn === 0),
      count: `${ofToday.filter(({ done }) => done).length}/${ofToday.length} concluídas`,
    },
    { name: 'Sem data', items: open.filter(({ dueIn }) => dueIn === null) },
  ].filter(({ items }) => items.length > 0);
  const task = all.find(({ id }) => id === editing);

  return (
    <div className="flex min-h-0 flex-1 flex-col space-y-5 overflow-y-auto p-4 pt-[17px]">
      {groups.map(({ name, items, late, count = items.length }) => (
        <section key={name} aria-label={name} className="space-y-1.5">
          <h2
            className={cn(
              'flex gap-2 px-1.5 text-[12px] leading-[16.8px] font-semibold',
              late && 'text-danger',
            )}
          >
            {name}
            <span className="text-ink-tertiary font-normal tabular-nums">{count}</span>
          </h2>
          <ul className="space-y-1">
            {items.map((item) => (
              <TaskRow
                key={item.id}
                task={item}
                phase={phases[item.id] ?? null}
                // A late one already says for how many days.
                when={late ? null : item.time}
                actions={actions}
              />
            ))}
          </ul>
        </section>
      ))}
      {groups.length === 0 && (
        <p
          role="status"
          className="text-ink-tertiary grid flex-1 place-items-center text-center text-[12px]"
        >
          Nenhuma tarefa para hoje
        </p>
      )}
      <Link
        href="/tasks"
        className="text-ink-tertiary hover:text-ink focus-visible:ring-ring self-start rounded-sm px-1.5 text-[12px] outline-none focus-visible:ring-2"
      >
        Ver todas as tarefas
      </Link>
      {task && (
        <TaskWindow open={task} today={today} onFinish={toggle} onClose={() => edit(null)} />
      )}
    </div>
  );
}
