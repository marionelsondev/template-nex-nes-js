import { Check, File } from 'lucide-react';
import { memo } from 'react';
import { NameAvatar } from '@/components/base/name-avatar';
import { RecordLink } from '@/components/base/record-link';
import { cn } from '@/lib/utils';
import { personName } from '@/mock/people';
import { projectName } from '@/mock/projects';
import type { MockTask } from '@/mock/tasks';
import { PriorityIcon, TaskTypeGlyph, typeNames } from './task-looks';
import type { TaskPhase } from './use-task-check';
import './tasks.css';

/** The same object at every render, or each change would draw all the lines again. */
export interface TaskRowActions {
  open: (task: MockTask) => void;
  /** Completes, reopens or, while the five seconds run, undoes. */
  toggle: (task: MockTask) => void;
}

/** One task in a line, the same in the page and in the home. */
export const TaskRow = memo(function TaskRow({
  task,
  phase = null,
  project = true,
  owner = false,
  when,
  hint,
  actions,
}: {
  task: MockTask;
  /** Just completed: it waits with "Desfazer", and then leaves. */
  phase?: TaskPhase | null;
  project?: boolean;
  /** Ends with who it is for. */
  owner?: boolean;
  /** The day or the time, where nothing else on the screen says it. */
  when?: string | null;
  /** Said with the mouse over the title, where the day is not on the screen. */
  hint?: string | undefined;
  actions: TaskRowActions;
}) {
  const done = task.done && !phase;
  const late = !task.done && task.dueIn !== null && task.dueIn < 0 ? -task.dueIn : 0;
  const { type, ownerId } = task;
  return (
    <li
      data-record-id={task.id}
      data-phase={phase ?? undefined}
      className="task-row block list-none text-[13px] select-none"
    >
      <div className="task-line group/task hover:bg-hover flex h-(--task-row) cursor-pointer items-center gap-2 px-2 transition-colors duration-100">
        <label className="task-check grid size-4 shrink-0 before:absolute before:-inset-1.5 pointer-coarse:before:-inset-y-3 pointer-coarse:before:-right-4 pointer-coarse:before:-left-2">
          <input
            type="checkbox"
            aria-label={`Concluir ${task.title}`}
            checked={task.done || phase !== null}
            disabled={phase === 'leaving'}
            onChange={() => actions.toggle(task)}
            className="peer relative border-line-normal checked:border-ink checked:bg-ink focus-visible:ring-ring col-start-1 row-start-1 size-4 appearance-none rounded-sm border outline-none group-hover/task:not-checked:bg-surface focus-visible:ring-2"
          />
          <Check
            aria-hidden="true"
            strokeWidth={2.5}
            className="text-surface pointer-events-none invisible relative col-start-1 row-start-1 size-3 place-self-center peer-checked:visible"
          />
        </label>
        <span className={cn('task-extra shrink-0', done && 'opacity-50')}>
          <span className="text-ink-soft grid size-4 place-items-center">
            <PriorityIcon priority={task.priority} />
          </span>
        </span>
        <button
          type="button"
          title={hint}
          onClick={() => actions.open(task)}
          className={cn(
            '-mt-[3px] min-w-0 text-left leading-9 outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset',
            done && 'opacity-50',
          )}
        >
          <span className="task-strike block truncate font-medium">{task.title}</span>
        </button>
        {task.note && (
          <span className="task-extra text-ink-tertiary shrink-0">
            <File role="img" aria-label="Tem descrição" className="mt-px -ml-px size-[13px]" />
          </span>
        )}
        {phase && (
          <button
            type="button"
            disabled={phase === 'leaving'}
            onClick={() => actions.toggle(task)}
            className="task-undo task-check border-line-normal bg-surface text-ink hover:bg-surface-subtle focus-visible:ring-ring flex h-6 shrink-0 items-center gap-1.5 rounded-full border px-1.5 text-[12px] leading-[16.8px] outline-none focus-visible:ring-2"
          >
            Desfazer
            <kbd className="bg-surface-sunken text-ink-tertiary rounded-full px-1.5 font-sans text-[11px] font-medium pointer-coarse:hidden">
              Ctrl+Z
            </kbd>
          </button>
        )}
        <span className="task-extra task-check pointer-events-none ml-auto max-w-[45%] min-w-0 shrink-0 empty:hidden [&_a]:pointer-events-auto">
          <span className="flex min-w-0 items-center gap-2">
            {project && task.projectId && (
              <RecordLink
                href={`/board?open=${task.projectId}`}
                className="border-line/50 text-ink-soft group-hover/task:bg-surface hover:text-ink focus-visible:ring-ring max-w-full min-w-0 truncate rounded-full border pr-[7px] pl-1.5 text-[13px] leading-6 font-medium outline-none focus-visible:ring-2 max-sm:hidden"
              >
                {projectName(task.projectId)}
              </RecordLink>
            )}
            {type && (
              <>
                <TaskTypeGlyph type={type} className="text-ink-tertiary mx-px size-3.5" />
                <span className="sr-only">{typeNames[type]}</span>
              </>
            )}
            {late > 0 && <span className="text-ink -mt-[3px] shrink-0">{late}d</span>}
            {when && (
              <span className="text-ink-tertiary -mt-[2px] shrink-0 text-[12px] tabular-nums">
                {when}
              </span>
            )}
            {owner && ownerId && (
              <span title={personName(ownerId)} className="ml-2 shrink-0">
                <NameAvatar
                  name={personName(ownerId)}
                  seed={ownerId}
                  className="size-5 rounded-md"
                />
                <span className="sr-only">{personName(ownerId)}</span>
              </span>
            )}
          </span>
        </span>
      </div>
    </li>
  );
});
