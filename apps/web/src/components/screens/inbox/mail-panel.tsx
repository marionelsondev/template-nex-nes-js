'use client';

import { Archive, ArchiveRestore, Columns3, Mail } from 'lucide-react';
import { PanelButton, ReadingPanel } from '@/components/base/reading-panel';
import { RecordLink } from '@/components/base/record-link';
import { cn } from '@/lib/utils';
import type { MockDraft, MockThread } from '@/mock/messages';
import { projectName } from '@/mock/projects';
import { replyDraft } from './mail';
import { MailComposer } from './mail-composer';
import { MailMessages } from './mail-messages';

/** A conversation open over the list, with what is being written in it. */
export function MailPanel({
  thread,
  today,
  onClose,
  onPrevious,
  onNext,
  onArchive,
  onUnread,
  onDraft,
  onSend,
  onSave,
}: {
  thread: MockThread;
  today: string;
  onClose: () => void;
  onPrevious: (() => void) | null;
  onNext: (() => void) | null;
  onArchive: () => void;
  onUnread: () => void;
  onDraft: (draft: MockDraft | null) => void;
  onSend: (message: MockDraft) => void;
  onSave: (message: MockDraft) => void;
}) {
  const { draft, messages, projectId, archived } = thread;
  const subject = (messages.length ? thread.subject : draft?.subject)?.trim() || 'Sem assunto';
  return (
    <ReadingPanel
      label="Conversa"
      open={thread.id}
      onClose={onClose}
      onPrevious={onPrevious}
      onNext={onNext}
      actions={
        messages.length > 0 && (
          <>
            <PanelButton icon={Mail} label="Marcar como não lida" onClick={onUnread} />
            <PanelButton
              icon={archived ? ArchiveRestore : Archive}
              label={archived ? 'Mover para a caixa de entrada' : 'Arquivar'}
              onClick={onArchive}
            />
          </>
        )
      }
    >
      <section aria-label={`Conversa: ${subject}`} className="flex min-h-0 flex-1 flex-col">
        <div
          className={cn('overflow-y-auto px-6 pt-5 pb-6', messages.length > 0 && 'min-h-0 flex-1')}
        >
          <h2 className="text-xl leading-snug font-semibold break-words">{subject}</h2>
          {projectId && (
            <RecordLink
              href={`/board?open=${projectId}`}
              title="Abrir projeto"
              className="text-ink-soft hover:text-ink focus-visible:ring-ring text-caption mt-3 inline-flex h-6 max-w-full min-w-0 items-center gap-1.5 rounded-sm outline-none focus-visible:ring-2"
            >
              <Columns3 className="text-ink-tertiary size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{projectName(projectId)}</span>
            </RecordLink>
          )}
          {messages.length > 0 && (
            <div className="border-line mt-4 border-t">
              <MailMessages
                key={thread.id}
                messages={messages}
                today={today}
                onReply={draft ? null : (message, all) => onDraft(replyDraft(thread, message, all))}
              />
            </div>
          )}
        </div>
        {draft && (
          <div
            className={cn(
              'border-line bg-card flex flex-col border-t',
              messages.length ? 'max-h-[70%] shrink-0' : 'min-h-0 flex-1',
            )}
          >
            <MailComposer
              key={thread.id}
              title={messages.length ? 'Resposta' : 'Rascunho'}
              draft={draft}
              answering={messages.length > 0}
              onChange={onDraft}
              onSend={onSend}
              onSave={onSave}
              onDiscard={() => onDraft(null)}
              className="min-h-0 flex-1"
            />
          </div>
        )}
      </section>
    </ReadingPanel>
  );
}
