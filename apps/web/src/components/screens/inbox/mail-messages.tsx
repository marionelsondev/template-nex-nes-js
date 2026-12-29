'use client';

import { ChevronDown, Paperclip, Reply, ReplyAll } from 'lucide-react';
import { useState } from 'react';
import { LinkedText } from '@/components/base/linked-text';
import { NameAvatar } from '@/components/base/name-avatar';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { contactName, contactSeed, type MockAttachment, type MockMessage } from '@/mock/messages';
import { addDays, dayAndMonth } from '../days';

const size = (bytes: number) =>
  bytes < 1_048_576
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1_048_576).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`;

function AddressLine({ label, values }: { label: string; values: string[] }) {
  if (!values.length) return null;
  return (
    <div className="flex gap-2">
      <dt className="text-ink-tertiary w-24 shrink-0">{label}</dt>
      <dd className="min-w-0 break-words">{values.join(', ')}</dd>
    </div>
  );
}

function Attachments({ files }: { files: MockAttachment[] }) {
  if (!files.length) return null;
  return (
    <ul aria-label="Anexos" className="mt-4 flex flex-wrap gap-2">
      {files.map(({ name, bytes }) => (
        <li
          key={name}
          className="border-line rounded-pill text-caption text-ink-soft inline-flex max-w-full min-w-0 items-center gap-2 border px-2.5 py-1"
        >
          <Paperclip className="text-ink-tertiary size-3.5 shrink-0" aria-hidden />
          <span className="truncate">{name}</span>
          <span className="text-ink-tertiary shrink-0 tabular-nums">{size(bytes)}</span>
        </li>
      ))}
    </ul>
  );
}

function Message({
  message,
  today,
  open,
  onToggle,
  onReply,
}: {
  message: MockMessage;
  today: string;
  open: boolean;
  onToggle: () => void;
  /** Null: an answer is already being written. */
  onReply: ((all: boolean) => void) | null;
}) {
  const [details, setDetails] = useState(false);
  const { from, to, cc, text } = message;
  const name = contactName(from);
  const names = to.map(contactName);
  const summary = `Para ${names.slice(0, 2).join(', ')}${names.length > 2 ? ` +${names.length - 2}` : ''}`;
  return (
    <article className="border-line/50 border-b py-4 last:border-b-0">
      <header className="flex items-start gap-3">
        <NameAvatar name={name} seed={contactSeed(from)} className="mt-1" />
        <div className="min-w-0 flex-1">
          <button
            type="button"
            aria-expanded={open}
            aria-label={`${open ? 'Recolher' : 'Abrir'} a mensagem de ${name}`}
            className="focus-visible:ring-ring flex w-full min-w-0 flex-wrap items-baseline gap-x-2 rounded-sm text-left outline-none focus-visible:ring-2"
            onClick={onToggle}
          >
            <span className="text-body font-semibold">{name}</span>
            {name !== from && (
              <span className="text-muted-foreground text-caption min-w-0 truncate">
                &lt;{from}&gt;
              </span>
            )}
            <span className="text-muted-foreground text-caption ml-auto shrink-0 tabular-nums">
              {dayAndMonth(addDays(today, message.dayIn))}, {message.time}
            </span>
          </button>
          {open ? (
            <button
              type="button"
              aria-expanded={details}
              className="text-muted-foreground hover:text-ink focus-visible:ring-ring text-caption mt-0.5 inline-flex max-w-full items-center gap-1 rounded-sm outline-none focus-visible:ring-2"
              onClick={() => setDetails(!details)}
            >
              <span className="truncate">{summary}</span>
              <ChevronDown
                aria-hidden
                className={cn('size-3 shrink-0 transition-transform', details && 'rotate-180')}
              />
              <span className="sr-only">Detalhes da mensagem</span>
            </button>
          ) : (
            <p className="text-muted-foreground text-caption mt-0.5 truncate">{text}</p>
          )}
        </div>
      </header>
      {open && (
        <div className="pl-9">
          {details && (
            <dl className="text-caption mt-2 space-y-1">
              <AddressLine label="De" values={[from]} />
              <AddressLine label="Para" values={to} />
              <AddressLine label="Cc" values={cc} />
            </dl>
          )}
          <LinkedText text={text} className="text-ink-soft text-body mt-3 leading-relaxed" />
          <Attachments files={message.attachments} />
          {onReply && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => onReply(false)}>
                <Reply aria-hidden />
                Responder
              </Button>
              {to.length + cc.length > 1 && (
                <Button type="button" variant="outline" size="sm" onClick={() => onReply(true)}>
                  <ReplyAll aria-hidden />
                  Responder a todos
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </article>
  );
}

/** The history of a conversation: older messages folded, the latest one open. */
export function MailMessages({
  messages,
  today,
  onReply,
}: {
  messages: MockMessage[];
  today: string;
  onReply: ((message: MockMessage, all: boolean) => void) | null;
}) {
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const last = messages.at(-1)?.id;
  return (
    <ol aria-label="Mensagens da conversa">
      {messages.map((message) => {
        const open = toggled[message.id] ?? message.id === last;
        return (
          <li key={message.id}>
            <Message
              message={message}
              today={today}
              open={open}
              onToggle={() => setToggled((now) => ({ ...now, [message.id]: !open }))}
              onReply={onReply && ((all) => onReply(message, all))}
            />
          </li>
        );
      })}
    </ol>
  );
}
