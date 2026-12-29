'use client';

import { Check, ChevronRight, File, Plus, SquareCheck, Trash2, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { TextEditor } from '@/components/editor';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { projectName } from '@/mock/projects';
import type { MockTask } from '@/mock/tasks';
import { addDays, daysBetween } from '../days';
import { edge, OwnerPicker, PriorityPicker, SchedulePicker, TypePicker } from './task-controls';
import type { TaskDraft } from './task-draft';

/** Creating or changing a task. */
export function TaskFormDialog({
  start,
  task,
  today,
  onSave,
  onFinish,
  onDelete,
  onClose,
}: {
  /** What a new one starts with, or the task as it is. */
  start: TaskDraft;
  /** Left out: it is a new one. */
  task?: MockTask | undefined;
  today: string;
  onSave: (draft: TaskDraft) => void;
  /** Completes it, or opens it again. */
  onFinish?: () => void;
  onDelete?: () => void;
  onClose: () => void;
}) {
  const [open, setOpen] = useState(true);
  const [draft, setDraft] = useState(start);
  const [dirty, setDirty] = useState(false);
  const [asking, setAsking] = useState<'leave' | 'delete' | null>(null);
  const title = useRef<HTMLTextAreaElement>(null);
  const change = (next: Partial<TaskDraft>) => {
    setDraft((now) => ({ ...now, ...next }));
    setDirty(true);
  };
  const ready = !!draft.title.trim() && (!task || dirty);
  function submit() {
    if (!ready) return;
    onSave({ ...draft, title: draft.title.trim() });
    setOpen(false);
  }
  /** Esc, a click outside and the button: what was written is not lost without asking. */
  const close = () => (dirty ? setAsking('leave') : setOpen(false));
  const label = task ? 'Tarefa' : 'Adicionar tarefa';
  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent
        aria-describedby={undefined}
        showCloseButton={false}
        onEscapeKeyDown={(event) => {
          // Esc is first of the menu of the description.
          if (document.activeElement?.hasAttribute('aria-controls')) event.preventDefault();
        }}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          if (task) (event.currentTarget as HTMLElement).focus();
          else title.current?.focus();
        }}
        // Leaves the screen first: only then the page forgets it.
        onCloseAutoFocus={onClose}
        className="shadow-popover max-h-[80dvh] w-[calc(100vw-24px)] max-w-[700px] overflow-x-hidden overflow-y-auto text-[13px] font-medium duration-150 ease-[cubic-bezier(.23,1,.32,1)] data-open:zoom-in-98 data-closed:zoom-out-98"
      >
        <form
          className="flex min-h-[380px] flex-col p-2.5"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <div className="bg-[light-dark(var(--color-surface-canvas),var(--color-control-raised))] flex min-h-11 shrink-0 items-center gap-2 rounded-lg p-2">
            {draft.projectId && (
              <>
                <span className="text-ink-soft bg-elevated flex h-[25px] max-w-56 min-w-0 items-center gap-1 rounded-full pr-0.5 pl-1.5 leading-6">
                  <span className="truncate">{projectName(draft.projectId)}</span>
                  <button
                    type="button"
                    aria-label={`Tirar ${projectName(draft.projectId)} da tarefa`}
                    onClick={() => change({ projectId: null })}
                    className="hover:bg-active hover:text-ink focus-visible:ring-ring grid size-5 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-1"
                  >
                    <X className="size-2.5" />
                  </button>
                </span>
                <ChevronRight aria-hidden className="text-ink-soft size-4 shrink-0" />
              </>
            )}
            <DialogTitle className="flex shrink-0 items-center gap-2 font-sans text-[13px] leading-[18.2px] font-medium">
              <SquareCheck aria-hidden className="text-ink-soft size-4 [&_rect]:[rx:6px]" />
              <span className="mb-0.5">{label}</span>
            </DialogTitle>
          </div>
          <div className="mx-2 mt-[11px] flex flex-1 flex-col gap-3.5">
            <div className="flex gap-2.5">
              {task && (
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={task.done}
                  aria-label={`${task.done ? 'Reabrir' : 'Concluir'}: ${task.title}`}
                  title={task.done ? 'Reabrir' : 'Concluir'}
                  onClick={() => {
                    // What was changed in the window is saved first.
                    if (ready) onSave({ ...draft, title: draft.title.trim() });
                    setOpen(false);
                    onFinish?.();
                  }}
                  className="border-line-normal hover:border-line-strong aria-checked:bg-ink text-surface focus-visible:ring-ring mt-1 grid size-4 shrink-0 place-items-center rounded-sm border outline-none focus-visible:ring-2 aria-checked:border-transparent"
                >
                  {task.done && <Check aria-hidden strokeWidth={3} className="size-3" />}
                </button>
              )}
              <textarea
                ref={title}
                rows={1}
                aria-label="Título"
                placeholder="O que precisa ser feito?"
                maxLength={200}
                value={draft.title}
                onChange={(event) => change({ title: event.target.value.replaceAll('\n', ' ') })}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
                  event.preventDefault();
                  submit();
                }}
                className="text-ink placeholder:text-ink-tertiary field-sizing-content min-h-6 w-full min-w-0 flex-1 resize-none bg-transparent text-[16px] leading-6 font-normal outline-none placeholder:font-medium"
              />
            </div>
            <div className="flex flex-1 gap-2.5">
              <File aria-hidden className="text-ink-tertiary mx-px mt-0.5 size-3.5 shrink-0" />
              <TextEditor
                aria-label="Descrição"
                placeholder="Adicionar descrição"
                value={draft.note}
                onChange={(note) => change({ note })}
                className="text-ink-soft -mt-0.5 min-w-0 flex-1 text-[13px] leading-[18.2px] font-normal"
              />
            </div>
          </div>
          <div className="mt-3 flex shrink-0 flex-wrap items-center justify-between gap-2 p-1.5">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <SchedulePicker
                value={{
                  date: draft.dueIn === null ? null : addDays(today, draft.dueIn),
                  time: draft.time,
                }}
                today={today}
                change={({ date, time }) =>
                  change({ dueIn: date === null ? null : daysBetween(today, date), time })
                }
              />
              <OwnerPicker value={draft.ownerId} change={(ownerId) => change({ ownerId })} />
              <PriorityPicker value={draft.priority} change={(priority) => change({ priority })} />
              <TypePicker value={draft.type} change={(type) => change({ type })} />
            </div>
            <div className="ml-auto flex shrink-0 items-center gap-2">
              {onDelete && (
                <button
                  type="button"
                  aria-label="Excluir tarefa"
                  title="Excluir tarefa"
                  onClick={() => setAsking('delete')}
                  className="text-ink-soft hover:bg-active hover:text-ink focus-visible:ring-ring grid size-8 place-items-center rounded-full outline-none focus-visible:ring-2"
                >
                  <Trash2 aria-hidden className="size-4" />
                </button>
              )}
              <button
                type="button"
                className={cn(
                  edge,
                  'hover:bg-active focus-visible:ring-ring h-[30px] rounded-full px-[9.5px] pb-0.5 outline-none focus-visible:ring-2',
                )}
                onClick={close}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={!ready}
                className={cn(
                  'bg-ink text-surface focus-visible:ring-ring inline-flex h-[30px] items-center gap-1 rounded-full px-2.5 transition-opacity duration-100 outline-none hover:opacity-75 focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-20',
                  !task && 'pr-3',
                )}
              >
                {!task && <Plus aria-hidden className="size-4" />}
                <span className="mb-0.5">{task ? 'Salvar alterações' : 'Criar tarefa'}</span>
              </button>
            </div>
          </div>
        </form>
        <ConfirmDialog
          open={asking !== null}
          title={
            asking === 'delete'
              ? 'Excluir tarefa'
              : task
                ? 'Descartar as alterações?'
                : 'Descartar o que você preencheu?'
          }
          description={
            asking === 'delete'
              ? 'Dá para desfazer logo depois de excluir.'
              : 'Se sair agora, você perde o que digitou.'
          }
          confirmLabel={asking === 'delete' ? 'Excluir' : 'Descartar'}
          destructive
          onConfirm={() => {
            if (asking === 'delete') onDelete?.();
            setAsking(null);
            setOpen(false);
          }}
          onCancel={() => setAsking(null)}
        />
      </DialogContent>
    </Dialog>
  );
}
