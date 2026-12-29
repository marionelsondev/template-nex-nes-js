'use client';

import { Columns3, FilePen, Paperclip, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { projectName } from '@/mock/projects';
import { addDays, dayAndMonth } from '../days';
import { dayGroup, isDrafting, participantNames, type Folder, type ThreadLine } from './mail';
import { RowMenu, RowMenuButton, type RowActions } from './mail-row-menu';

/** End of a row: what it is about is plain text; only the attachment is a pill. */
function RowTag({
  icon: Icon,
  pill = false,
  children,
}: {
  icon: LucideIcon;
  pill?: boolean;
  children: string;
}) {
  return (
    <span
      className={cn(
        'text-caption inline-flex h-6 max-w-44 min-w-0 items-center gap-1.5',
        pill ? 'border-line text-ink-soft rounded-pill border px-2' : 'text-ink-tertiary',
      )}
    >
      <Icon className="size-3 shrink-0" aria-hidden />
      <span className="truncate">{children}</span>
    </span>
  );
}

function MailRow({
  line: { thread, dayIn, time },
  folder,
  today,
  selected,
  checked,
  onCheck,
  onOpen,
  ...actions
}: RowActions & {
  line: ThreadLine;
  folder: Folder;
  today: string;
  selected: boolean;
  checked: boolean;
  onCheck: (value: boolean) => void;
  onOpen: () => void;
}) {
  const { unread, draft, projectId } = thread;
  const drafts = folder === 'drafts';
  const subject = (drafts ? draft?.subject : thread.subject)?.trim() || 'Sem assunto';
  const preview = drafts ? draft?.text : thread.messages.at(-1)?.text;
  const attachment = thread.messages.flatMap(({ attachments }) => attachments).at(-1);
  const strong = unread || selected ? 'text-ink font-medium' : 'text-ink-soft';
  // A new message that was not sent has nothing to archive or to mark as read.
  const menu = thread.messages.length > 0;
  const row = (
    <div
      className={cn(
        'group/mail data-[state=open]:bg-surface-subtle relative flex items-stretch rounded-lg',
        selected || checked ? 'bg-surface-subtle' : 'hover:bg-surface-subtle',
      )}
    >
      <label className="flex shrink-0 cursor-pointer items-center py-2 pr-1 pl-2 pointer-coarse:pr-4">
        <input
          type="checkbox"
          className="mail-check"
          aria-label={`Selecionar: ${subject}`}
          checked={checked}
          onChange={(event) => onCheck(event.target.checked)}
        />
      </label>
      <button
        type="button"
        aria-current={selected ? 'true' : undefined}
        data-reading-row={thread.id}
        onClick={onOpen}
        className="focus-visible:ring-ring text-body flex min-w-0 flex-1 items-center gap-3 rounded-lg py-2 pr-3 pl-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset"
      >
        <span className="flex min-w-0 flex-1 flex-col gap-1 @2xl:h-5 @2xl:flex-row @2xl:items-center @2xl:gap-4">
          <span
            className={cn('flex min-w-0 items-center gap-2 @2xl:w-[18cqw] @2xl:shrink-0', strong)}
          >
            {unread && (
              <>
                <span aria-hidden className="bg-primary size-1.5 shrink-0 rounded-full" />
                <span className="sr-only">Não lida</span>
              </>
            )}
            <span className="truncate">{participantNames(thread) || 'Sem participantes'}</span>
          </span>
          <span className="min-w-0 flex-1 truncate">
            <span className={strong}>{subject}</span>
            {preview && (
              <span className="text-ink-tertiary">
                {' · '}
                {preview}
              </span>
            )}
          </span>
          <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 empty:hidden @2xl:shrink-0 @2xl:flex-nowrap @2xl:justify-end">
            {projectId && <RowTag icon={Columns3}>{projectName(projectId)}</RowTag>}
            {attachment && (
              <RowTag icon={Paperclip} pill>
                {attachment.name}
              </RowTag>
            )}
          </span>
        </span>
        <span className="text-muted-foreground text-caption flex shrink-0 items-center gap-2">
          {!drafts && isDrafting(thread) && (
            <span title="Rascunho não enviado" className="text-ink-soft">
              <FilePen className="size-3.5" aria-hidden />
              <span className="sr-only">Rascunho não enviado</span>
            </span>
          )}
          <span
            className={cn(
              'min-w-14 text-right tabular-nums',
              menu &&
                'group-focus-within/mail:opacity-0 group-hover/mail:opacity-0 group-data-[state=open]/mail:opacity-0 pointer-coarse:mr-8 pointer-coarse:opacity-100!',
            )}
          >
            {/* Under "Ontem" the day was already said: the time is worth more there. */}
            {dayIn >= -1 ? time : dayAndMonth(addDays(today, dayIn))}
          </span>
        </span>
      </button>
      {menu && (
        <RowMenuButton
          label={`Mais opções: ${subject}`}
          className="absolute top-1/2 right-3 -translate-y-1/2 opacity-0 group-focus-within/mail:opacity-100 group-hover/mail:opacity-100 group-data-[state=open]/mail:opacity-100 pointer-coarse:opacity-100"
        />
      )}
    </div>
  );
  return menu ? (
    <RowMenu thread={thread} {...actions}>
      {row}
    </RowMenu>
  ) : (
    row
  );
}

/** The conversations of the folder, in groups of days. */
export function MailList({
  lines,
  folder,
  today,
  selectedId,
  checked,
  onCheck,
  onOpen,
  ...actions
}: RowActions & {
  lines: ThreadLine[];
  folder: Folder;
  today: string;
  selectedId: string | null;
  checked: ReadonlySet<string>;
  onCheck: (id: string, value: boolean) => void;
  onOpen: (id: string) => void;
}) {
  return (
    <ul aria-label="Conversas" className="flex flex-col gap-0.5">
      {lines.map((line, index) => {
        const { id } = line.thread;
        const group = dayGroup(line.dayIn);
        const before = lines[index - 1];
        return (
          <li key={id}>
            {(!before || dayGroup(before.dayIn) !== group) && (
              <h2
                className={cn(
                  'bg-surface-subtle border-line text-ink text-body sticky top-0 z-10 mb-2 rounded-lg border px-2.5 py-[7px] font-medium',
                  before && 'mt-4',
                )}
              >
                {group}
              </h2>
            )}
            <MailRow
              line={line}
              folder={folder}
              today={today}
              selected={id === selectedId}
              checked={checked.has(id)}
              onCheck={(value) => onCheck(id, value)}
              onOpen={() => onOpen(id)}
              {...actions}
            />
          </li>
        );
      })}
    </ul>
  );
}
