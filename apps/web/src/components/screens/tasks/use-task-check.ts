import { useCallback, useEffect, useRef, useState } from 'react';
import { taskMemory, type MockTask } from '@/mock/tasks';

/** How long the line stays in view, with "Desfazer": five seconds, and a moment with them over. */
const HOLD_MS = 5_450;
/** The time the line takes to close. */
const LEAVE_MS = 320;

export type TaskPhase = 'done' | 'leaving';

const mark = (id: string, done: boolean) =>
  taskMemory.set((now) => now.map((task) => (task.id === id ? { ...task, done } : task)));

/** Completes a task and keeps its line in view for five seconds, with the way back. */
export function useTaskCheck() {
  const [phases, setPhases] = useState<Readonly<Record<string, TaskPhase>>>({});
  /** The ones that can still be undone, the last one at the end. */
  const waiting = useRef(new Map<string, number>());

  const show = (id: string, phase: TaskPhase | null) =>
    setPhases(({ [id]: _, ...rest }) => (phase ? { ...rest, [id]: phase } : rest));

  const undo = useCallback((id: string) => {
    window.clearTimeout(waiting.current.get(id));
    waiting.current.delete(id);
    show(id, null);
    mark(id, false);
  }, []);

  const toggle = useCallback(
    (task: Pick<MockTask, 'id' | 'done'>) => {
      const { id } = task;
      if (waiting.current.has(id)) return undo(id);
      if (task.done) return mark(id, false);
      mark(id, true);
      show(id, 'done');
      const leave = () => {
        waiting.current.delete(id);
        show(id, 'leaving');
        window.setTimeout(() => show(id, null), LEAVE_MS);
      };
      waiting.current.set(id, window.setTimeout(leave, HOLD_MS));
    },
    [undo],
  );

  useEffect(() => {
    const timers = waiting.current;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== 'z' || !(event.ctrlKey || event.metaKey) || event.shiftKey)
        return;
      const field = (event.target as Element).closest(
        'input:not([type=checkbox]), textarea, [contenteditable]',
      );
      const last = [...timers.keys()].at(-1);
      if (field || !last) return;
      event.preventDefault();
      undo(last);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      for (const timer of timers.values()) window.clearTimeout(timer);
    };
  }, [undo]);

  return { phases, toggle };
}
