'use client';

import { useToast } from '@/components/layout/toast-provider';
import { lazyOnIdle } from '@/lib/lazy';
import { taskMemory, type MockTask } from '@/mock/tasks';
import { emptyTask, type TaskDraft } from './task-draft';

const TaskFormDialog = lazyOnIdle(() => import('./task-form-dialog').then((m) => m.TaskFormDialog));

/** What the window of a task is open for: a new one, with what is already known, or one there is. */
export type TaskWindowFor = Partial<TaskDraft> | MockTask;

/** The window of a task, with what it changes in the memory of the example. */
export function TaskWindow({
  open,
  today,
  onFinish,
  onClose,
}: {
  open: TaskWindowFor;
  today: string;
  onFinish: (task: MockTask) => void;
  onClose: () => void;
}) {
  const toast = useToast();
  if (!('id' in open))
    return (
      <TaskFormDialog
        start={{ ...emptyTask, ...open }}
        today={today}
        onSave={(draft) => {
          taskMemory.set((now) => [...now, { ...draft, id: crypto.randomUUID(), done: false }]);
          toast({ message: 'Tarefa criada' });
        }}
        onClose={onClose}
      />
    );
  const { id } = open;
  return (
    <TaskFormDialog
      key={id}
      start={open}
      task={open}
      today={today}
      onSave={(draft) =>
        taskMemory.set((now) => now.map((task) => (task.id === id ? { ...task, ...draft } : task)))
      }
      onFinish={() => onFinish(open)}
      onDelete={() => {
        taskMemory.set((now) => now.filter((task) => task.id !== id));
        toast({
          message: 'Tarefa excluída',
          undo: () => taskMemory.set((now) => [...now, open]),
        });
      }}
      onClose={onClose}
    />
  );
}
