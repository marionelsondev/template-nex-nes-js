'use client';

import { Send } from 'lucide-react';
import { useId, useState } from 'react';
import { Notice } from '@/components/base/notice';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { MockDraft } from '@/mock/messages';
import { refusalOf, splitRecipients, uniqueEmails } from './mail';
import { MailRecipients } from './mail-recipients';

const blank = { to: '', cc: '', bcc: '' };
type Field = keyof typeof blank;
const labels: Record<Field, string> = { to: 'Para', cc: 'Cc', bcc: 'Cco' };

/** A message being written, new or an answer. */
export function MailComposer({
  title,
  draft,
  answering = false,
  onChange,
  onSend,
  onSave,
  onDiscard,
  className,
}: {
  title: string;
  draft: MockDraft;
  /** The focus starts in the text: who it goes to is already there. */
  answering?: boolean;
  onChange: (next: MockDraft) => void;
  onSend: (message: MockDraft) => void;
  onSave: (message: MockDraft) => void;
  onDiscard: () => void;
  className?: string;
}) {
  const subjectId = useId();
  const [pending, setPending] = useState(blank);
  const [copies, setCopies] = useState(draft.cc.length + draft.bcc.length > 0);
  // Who asks for the copies is going to write in them.
  const [copying, setCopying] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);

  const edit = (next: MockDraft) => {
    setRefusal(null);
    onChange(next);
  };
  /** With what is still being typed in the addresses. */
  const complete = (): MockDraft => {
    const all = (field: Field) =>
      uniqueEmails([...draft[field], ...splitRecipients(pending[field])]);
    return { ...draft, to: all('to'), cc: all('cc'), bcc: all('bcc') };
  };
  const send = () => {
    const message = complete();
    const problem = refusalOf(message);
    if (!problem) return onSend(message);
    onChange(message);
    setPending(blank);
    setRefusal(problem);
  };
  const recipients = (field: Field) => ({
    label: labels[field],
    emails: draft[field],
    pending: pending[field],
    onChange: (emails: string[], typed: string) => {
      setPending((now) => ({ ...now, [field]: typed }));
      edit({ ...draft, [field]: emails });
    },
  });

  return (
    <form
      aria-label={title}
      noValidate
      className={cn('flex min-h-0 flex-col', className)}
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
          event.preventDefault();
          send();
        }
      }}
    >
      {refusal && (
        <Notice tone="error" className="mx-4 mt-3">
          {refusal}
        </Notice>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <MailRecipients
          {...recipients('to')}
          autoFocus={!answering}
          trailing={
            !copies && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                className="text-ink-tertiary mt-0.5"
                onClick={() => {
                  setCopying(true);
                  setCopies(true);
                }}
              >
                Cc e Cco
              </Button>
            )
          }
        />
        {copies && (
          <>
            <MailRecipients {...recipients('cc')} autoFocus={copying} />
            <MailRecipients {...recipients('bcc')} />
          </>
        )}
        <div className="border-line flex items-center gap-2 border-b px-4 py-1.5">
          <label htmlFor={subjectId} className="text-ink-tertiary text-body min-w-12 shrink-0">
            Assunto
          </label>
          <input
            id={subjectId}
            type="text"
            value={draft.subject}
            autoComplete="off"
            className="text-body h-7 min-w-0 flex-1 bg-transparent outline-none"
            onChange={(event) => edit({ ...draft, subject: event.target.value })}
          />
        </div>
        <textarea
          aria-label="Mensagem"
          placeholder="Escreva a mensagem"
          value={draft.text}
          rows={answering ? 6 : 12}
          autoFocus={answering}
          className="placeholder:text-ink-tertiary text-body block w-full resize-y bg-transparent px-4 py-3 outline-none"
          onChange={(event) => edit({ ...draft, text: event.target.value })}
        />
      </div>
      <div className="border-line flex shrink-0 flex-wrap items-center gap-2 border-t px-4 py-3">
        <Button type="submit">
          <Send aria-hidden />
          Enviar
        </Button>
        <Button type="button" variant="outline" onClick={() => onSave(complete())}>
          Salvar rascunho
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="text-ink-soft ml-auto"
          onClick={onDiscard}
        >
          Descartar
        </Button>
      </div>
    </form>
  );
}
