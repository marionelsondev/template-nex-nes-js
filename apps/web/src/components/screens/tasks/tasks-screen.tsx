'use client';

import { ChevronDown, CircleCheck, Columns3, Plus, SearchX, UsersRound } from 'lucide-react';
import { Tabs } from 'radix-ui';
import { useEffect, useMemo, useState } from 'react';
import { EmptyState } from '@/components/base/empty-state';
import { NameAvatar } from '@/components/base/name-avatar';
import { RecordLink } from '@/components/base/record-link';
import { ConfirmDialog } from '@/components/confirm-dialog';
import type { RecordField, RecordRow } from '@/components/fields';
import { applyFilters, conditionsOf, FilterBar, type FilterRule } from '@/components/filters';
import { useToast } from '@/components/layout/toast-provider';
import { secondary } from '@/components/settings/catalog-ui';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { plainKey } from '@/lib/plain-key';
import { useStable } from '@/lib/use-stable';
import { me, people, personName } from '@/mock/people';
import { projects, stageLabels } from '@/mock/projects';
import { taskMemory, type MockTask, type TaskPriority, type TaskType } from '@/mock/tasks';
import { addDays, daysBetween } from '../days';
import { useOpened } from '../list/use-opened';
import { TaskAgenda } from './task-agenda';
import { priorityNames, typeNames } from './task-looks';
import { TaskWindow, type TaskWindowFor } from './task-window';
import { useTaskCheck } from './use-task-check';

const viewTab =
  'text-ink-tertiary border-line-normal hover:text-ink data-[state=active]:bg-surface data-[state=active]:text-ink data-[state=active]:border-line/60 data-[state=active]:shadow-xs focus-visible:ring-ring inline-flex h-7.5 items-center rounded-full border px-2.5 pb-0.5 text-[13px] transition-colors duration-150 outline-none focus-visible:ring-2';
const emptyBlock = 'bg-surface flex-1 justify-center rounded-lg [&>p]:-mt-[5px] [&>div]:mt-px';

const namesOf = <Id extends string>(names: Record<Id, string>) =>
  (Object.entries(names) as [Id, string][]).map(([id, label]) => ({ id, label }));

const fields: RecordField[] = [
  { key: 'name', label: 'Título', type: 'text', required: true },
  {
    key: 'status',
    label: 'Situação',
    type: 'choice',
    required: true,
    choices: [
      { id: 'open', label: 'Aberta' },
      { id: 'done', label: 'Concluída' },
    ],
  },
  {
    key: 'priority',
    label: 'Prioridade',
    type: 'choice',
    required: true,
    choices: namesOf<TaskPriority>(priorityNames),
  },
  { key: 'type', label: 'Tipo', type: 'choice', choices: namesOf<TaskType>(typeNames) },
  {
    key: 'project',
    label: 'Projeto',
    type: 'choice',
    choices: projects.map(({ id, name }) => ({ id, label: name })),
  },
  { key: 'dueOn', label: 'Data', type: 'date' },
];
const conditions = conditionsOf(fields);

const rowOf = (task: MockTask, today: string): RecordRow => ({
  id: task.id,
  name: task.title,
  values: {
    status: task.done ? 'done' : 'open',
    priority: task.priority,
    type: task.type,
    project: task.projectId,
    dueOn: task.dueIn === null ? null : addDays(today, task.dueIn),
  },
});

const EVERYONE = 'all';
function Face({ id }: { id: string }) {
  return id === EVERYONE ? (
    <UsersRound aria-hidden className="mx-0.5 size-4 shrink-0" />
  ) : (
    <NameAvatar name={personName(id)} seed={id} className="size-5 rounded-md" />
  );
}

/** Whose tasks are on the screen: everyone or one person at a time. */
function OwnerMenu({ value, onChoose }: { value: string; onChoose: (id: string) => void }) {
  const options = [{ id: EVERYONE, name: 'Todas as pessoas' }, ...people];
  const name = options.find(({ id }) => id === value)!.name;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Responsável: ${name}`}
          className="border-line-normal data-[state=open]:border-line-strong focus-visible:ring-ring flex h-8 max-w-[250px] items-center gap-[5px] rounded-md border pr-2 pl-2.5 has-[svg:first-child]:pl-2 text-[13px] outline-none focus-visible:ring-2"
        >
          <Face id={value} />
          <span className="mb-0.5 truncate">{name}</span>
          <ChevronDown aria-hidden className="text-ink-soft ml-1 size-4 shrink-0" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="center"
        sideOffset={6}
        className="border-line flex w-[200px] flex-col gap-0.5 rounded-xl p-[5px]"
      >
        {options.map((option) => (
          <DropdownMenuItem
            key={option.id}
            aria-current={option.id === value || undefined}
            onSelect={() => onChoose(option.id)}
            className="focus:bg-line-strong aria-[current]:bg-line-strong min-h-[29.5px] gap-1.5 rounded-md px-[7.7px] py-1 font-normal"
          >
            <Face id={option.id} />
            <span className="truncate">{option.name}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The tasks: what is late, what has no date, the days near and the months. */
export function TasksScreen({ today }: { today: string }) {
  const all = taskMemory.use();
  const toast = useToast();
  const opened = useOpened();
  const { phases, toggle } = useTaskCheck();
  const [owner, setOwner] = useState(me.id);
  const [rules, setRules] = useState<FilterRule[]>([]);
  const [creating, setCreating] = useState<TaskWindowFor | null>(null);
  const [deletingOld, setDeletingOld] = useState(false);
  const actions = useStable({ open: ({ id }: MockTask) => opened.open(id), toggle });

  const mine = useMemo(
    () => all.filter(({ ownerId }) => owner === EVERYONE || ownerId === owner),
    [all, owner],
  );
  const shown = useMemo(() => {
    const byStatus = rules.some(({ field }) => field === 'status');
    const rows = applyFilters(
      mine
        // The ones just completed stay in place for as long as they can be undone.
        .filter(({ id, done }) => byStatus || !done || phases[id])
        .map((task) => rowOf(phases[task.id] ? { ...task, done: false } : task, today)),
      fields,
      rules,
      today,
    );
    const ids = new Set(rows.map(({ id }) => id));
    return mine.filter(({ id }) => ids.has(id));
  }, [mine, rules, phases, today]);
  const idle = projects.filter(
    ({ id, stage, ownerId }) =>
      stage !== 'done' &&
      (owner === EVERYONE || ownerId === owner) &&
      !all.some((task) => task.projectId === id && !task.done),
  );
  const open = all.find(({ id }) => id === opened.id);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (plainKey(event) !== 't') return;
      event.preventDefault();
      setCreating({});
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  function deleteOld() {
    const old = shown.filter(({ dueIn }) => dueIn !== null && dueIn < -14);
    taskMemory.set((now) => now.filter((task) => !old.includes(task)));
    setDeletingOld(false);
    toast({
      message: old.length === 1 ? '1 tarefa excluída' : `${old.length} tarefas excluídas`,
      undo: () => taskMemory.set((now) => [...now, ...old]),
    });
  }

  return (
    <Tabs.Root
      data-slot="list-screen"
      defaultValue="tasks"
      className="text-ink flex h-full min-h-0 flex-col text-[13px]"
    >
      {/* Without room for all in one line, who is responsible and the button go to a second one. */}
      <header className="flex min-h-[57px] shrink-0 flex-wrap items-center gap-2 pt-4 pr-5 pb-[9px] pl-6">
        <h1 className="mt-px mr-2.5 text-[14px] leading-[19.6px]">Tarefas</h1>
        <Tabs.List className="flex items-center gap-1.5" aria-label="Tarefas">
          <Tabs.Trigger value="tasks" className={viewTab}>
            Tarefas
          </Tabs.Trigger>
          <Tabs.Trigger value="recommendations" className={viewTab}>
            Recomendações{' '}
            {idle.length > 0 && (
              <span className="text-ink-tertiary ml-1 font-normal tabular-nums">{idle.length}</span>
            )}
          </Tabs.Trigger>
        </Tabs.List>
        <div className="ml-auto flex min-w-0 flex-wrap items-center gap-2">
          <OwnerMenu value={owner} onChoose={setOwner} />
          <button
            type="button"
            aria-keyshortcuts="T"
            className="border-line-normal text-ink hover:bg-surface-subtle inline-flex h-7.5 shrink-0 items-center gap-1 rounded-full border pr-3 pl-2.5 text-[13px]"
            onClick={() => setCreating({})}
          >
            <Plus aria-hidden className="size-4" />
            <span className="mb-0.5">Adicionar tarefa</span>
            <kbd
              aria-hidden
              className="text-ink-tertiary border-line-normal grid size-[18px] place-items-center rounded-sm border font-sans text-[10px] font-medium pointer-coarse:hidden"
            >
              T
            </kbd>
          </button>
        </div>
      </header>
      <Tabs.Content
        value="tasks"
        className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto px-2.5 outline-none"
      >
        {/* What passes under the strip does not show in its round corners. */}
        <div className="bg-background sticky top-0 z-3 shrink-0">
          <FilterBar
            title="Filtrar tarefas"
            conditions={conditions}
            rules={rules}
            onChange={setRules}
          />
        </div>
        <div className="bg-surface-subtle flex flex-1 flex-col rounded-b-xl px-1 pb-1">
          {shown.length || !rules.length ? (
            <TaskAgenda
              tasks={shown}
              today={today}
              owner={owner === EVERYONE}
              phases={phases}
              actions={actions}
              onAdd={(date) => setCreating({ dueIn: daysBetween(today, date) })}
              onDeleteOld={() => setDeletingOld(true)}
            />
          ) : (
            <EmptyState
              icon={SearchX}
              title="Nenhuma tarefa com esses filtros"
              className={emptyBlock}
              action={
                <button type="button" className={secondary} onClick={() => setRules([])}>
                  Limpar filtros
                </button>
              }
            >
              Mude um filtro ou limpe todos para ver mais.
            </EmptyState>
          )}
        </div>
      </Tabs.Content>
      <Tabs.Content
        value="recommendations"
        className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto px-2.5 outline-none"
      >
        <div className="bg-surface-subtle flex flex-1 flex-col rounded-xl p-1">
          {idle.length > 0 ? (
            <ul className="bg-surface flex-1 space-y-0.5 rounded-lg p-3">
              {idle.map(({ id, name, stage, ownerId }) => (
                <li
                  key={id}
                  className="hover:bg-hover flex h-9 items-center gap-2 rounded-lg px-2 text-[13px] transition-colors duration-100"
                >
                  <Columns3 aria-hidden className="text-ink-tertiary size-4 shrink-0" />
                  <RecordLink
                    href={`/board?open=${id}`}
                    className="focus-visible:ring-ring min-w-0 truncate rounded-sm font-medium outline-none hover:underline focus-visible:ring-2"
                  >
                    {name}
                  </RecordLink>
                  <span className="text-ink-tertiary shrink-0 text-[12px] max-sm:hidden">
                    {stageLabels[stage]}, sem próxima tarefa
                  </span>
                  <button
                    type="button"
                    aria-label={`Nova tarefa para ${name}`}
                    onClick={() => setCreating({ projectId: id })}
                    className="border-line-normal text-ink hover:bg-surface focus-visible:ring-ring ml-auto inline-flex h-6.5 shrink-0 items-center gap-1 rounded-full border pr-2.5 pl-2 text-[12px] outline-none focus-visible:ring-2"
                  >
                    <Plus aria-hidden className="size-3.5" />
                    Adicionar tarefa
                  </button>
                  {owner === EVERYONE && ownerId && (
                    <span title={personName(ownerId)} className="ml-1 shrink-0">
                      <Face id={ownerId} />
                    </span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={CircleCheck}
              title="Todo projeto aberto tem um próximo passo"
              className={emptyBlock}
            >
              Os projetos que ficarem sem tarefa aparecem aqui.
            </EmptyState>
          )}
        </div>
      </Tabs.Content>
      {(open ?? creating) && (
        <TaskWindow
          open={open ?? creating!}
          today={today}
          onFinish={toggle}
          onClose={() => {
            setCreating(null);
            if (open) opened.open(null);
          }}
        />
      )}
      <ConfirmDialog
        open={deletingOld}
        title="Excluir as tarefas atrasadas há mais de 2 semanas?"
        description="Dá para desfazer logo depois de excluir."
        confirmLabel="Excluir"
        destructive
        onConfirm={deleteOld}
        onCancel={() => setDeletingOld(false)}
      />
    </Tabs.Root>
  );
}
