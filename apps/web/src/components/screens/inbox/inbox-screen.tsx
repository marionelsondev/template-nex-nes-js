'use client';

import {
  Archive,
  ArchiveRestore,
  Check,
  ChevronDown,
  FilePen,
  FilterX,
  Inbox,
  Mail,
  MailOpen,
  Send,
  SquarePen,
  Trash2,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { EmptyState } from '@/components/base/empty-state';
import { useReadingList } from '@/components/base/reading-panel';
import type { RecordField, RecordRow } from '@/components/fields';
import { applyFilters, conditionsOf, FilterBar, type FilterRule } from '@/components/filters';
import { useToast } from '@/components/layout/toast-provider';
import { SelectionAction, SelectionBar } from '@/components/table';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { me } from '@/mock/people';
import {
  contactName,
  threadMemory,
  type MockDraft,
  type MockMessage,
  type MockThread,
} from '@/mock/messages';
import { addDays } from '../days';
import { useOpened } from '../list/use-opened';
import {
  isDrafting,
  newDraft,
  participants,
  rightNow,
  threadsOf,
  type Folder,
  type ThreadLine,
} from './mail';
import { MailList } from './mail-list';
import { MailPanel } from './mail-panel';
import { readLabel } from './mail-row-menu';
import { MessageWindow } from './message-window';

const channels = [
  { key: 'email', label: 'E-mail', icon: Mail },
  { key: 'team', label: 'Equipe', icon: UsersRound },
] as const;

interface FolderWords {
  label: string;
  icon: LucideIcon;
  empty: string;
  hint: string;
}
const folders: Record<Folder, FolderWords> = {
  inbox: {
    label: 'Caixa de entrada',
    icon: Inbox,
    empty: 'Caixa de entrada vazia',
    hint: 'As mensagens que chegarem aparecem aqui.',
  },
  sent: {
    label: 'Enviados',
    icon: Send,
    empty: 'Nenhuma mensagem enviada',
    hint: 'As mensagens que você enviar aparecem aqui.',
  },
  drafts: {
    label: 'Rascunhos',
    icon: FilePen,
    empty: 'Nenhum rascunho',
    hint: 'Mensagens salvas sem enviar ficam aqui, só para você.',
  },
  archived: {
    label: 'Arquivados',
    icon: Archive,
    empty: 'Nada arquivado',
    hint: 'As conversas que você arquivar ficam aqui.',
  },
};

const fields: RecordField[] = [
  { key: 'people', label: 'Participante', type: 'text' },
  { key: 'name', label: 'Assunto', type: 'text' },
  { key: 'text', label: 'Texto da mensagem', type: 'text' },
  { key: 'date', label: 'Data', type: 'date' },
  { key: 'unread', label: 'Não lida', type: 'boolean' },
  { key: 'files', label: 'Com anexo', type: 'boolean' },
];
const conditions = conditionsOf(fields);
const rowOf = ({ thread, dayIn }: ThreadLine, today: string): RecordRow => ({
  id: thread.id,
  name: thread.subject,
  values: {
    people: participants(thread)
      .map((email) => `${contactName(email)} ${email}`)
      .join(', '),
    text: [...thread.messages, ...(thread.draft ? [thread.draft] : [])]
      .map(({ text }) => text)
      .join('\n'),
    date: addDays(today, dayIn),
    unread: thread.unread,
    files: thread.messages.some(({ attachments }) => attachments.length > 0),
  },
});

const change = (ids: string[], to: Partial<MockThread>) =>
  threadMemory.set((now) =>
    now.map((thread) => (ids.includes(thread.id) ? { ...thread, ...to } : thread)),
  );
const messageOf = ({ to, cc, text }: MockDraft): MockMessage => ({
  id: crypto.randomUUID(),
  from: me.email,
  to,
  cc,
  text,
  attachments: [],
  ...rightNow(),
});

function FolderSelect({ value, onChange }: { value: Folder; onChange: (folder: Folder) => void }) {
  const { icon: Icon, label } = folders[value];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          aria-label={`Pasta: ${label}`}
          className="h-[31px] gap-2 rounded-md px-2.5"
        >
          <Icon aria-hidden className="text-ink-soft size-4" />
          {label}
          <ChevronDown aria-hidden className="text-ink-tertiary size-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-56">
        {(Object.entries(folders) as [Folder, FolderWords][]).map(
          ([folder, { icon: ItemIcon, label: name }]) => (
            <DropdownMenuItem
              key={folder}
              aria-current={folder === value ? 'true' : undefined}
              className={cn(folder === value && 'bg-selection')}
              onSelect={() => onChange(folder)}
            >
              <ItemIcon aria-hidden className="text-ink-soft" />
              {name}
              {folder === value && <Check aria-hidden className="ml-auto" />}
            </DropdownMenuItem>
          ),
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The messages: the list of a folder, and the conversation that is open over it. */
export function InboxScreen({ today }: { today: string }) {
  const all = threadMemory.use();
  const toast = useToast();
  const opened = useOpened();
  const open = all.find(({ id }) => id === opened.id);
  const [channel, setChannel] = useState<MockThread['channel']>(open?.channel ?? 'email');
  const [folder, setFolder] = useState<Folder>('inbox');
  const [rules, setRules] = useState<FilterRule[]>([]);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [writing, setWriting] = useState(false);
  /** The new message, kept while its window is closed. */
  const [message, setMessage] = useState<MockDraft | null>(null);

  const lines = useMemo(() => {
    const inside = threadsOf(all, channel, folder);
    const rows = applyFilters(
      inside.map((line) => rowOf(line, today)),
      fields,
      rules,
      today,
    );
    const ids = new Set(rows.map(({ id }) => id));
    return inside.filter(({ thread }) => ids.has(thread.id));
  }, [all, channel, folder, rules, today]);
  const checked = lines.map(({ thread }) => thread).filter(({ id }) => chosen.has(id));
  const checkedIds = checked.map(({ id }) => id);
  const allRead = checked.every(({ unread }) => !unread);
  const putAway = checked.every(({ archived }) => archived);
  const index = lines.findIndex(({ thread }) => thread.id === open?.id);
  const reading = useReadingList(open?.id ?? null, index);
  const { icon, empty, hint } = folders[folder];

  // Opened is read, wherever it was opened from.
  const unreadId = open?.unread ? open.id : null;
  useEffect(() => {
    if (unreadId) change([unreadId], { unread: false });
  }, [unreadId]);

  const goTo = (next: () => void) => {
    setChosen(new Set());
    opened.open(null);
    next();
  };
  const read = (ids: string[], value: boolean) => {
    setChosen(new Set());
    change(ids, { unread: !value });
  };
  const archive = (ids: string[], archived: boolean) => {
    setChosen(new Set());
    if (open && ids.includes(open.id)) opened.open(null);
    change(ids, { archived });
    const many = ids.length > 1;
    toast({
      message: archived
        ? many
          ? `${ids.length} conversas arquivadas`
          : 'Conversa arquivada'
        : many
          ? `${ids.length} conversas na caixa de entrada`
          : 'Conversa na caixa de entrada',
      undo: () => change(ids, { archived: !archived }),
    });
  };
  const discard = (ids: string[]) => {
    const before = all;
    setChosen(new Set());
    if (open && ids.includes(open.id) && !open.messages.length) opened.open(null);
    threadMemory.set((now) =>
      now
        .filter(({ id, messages }) => !ids.includes(id) || messages.length > 0)
        .map((thread) => (ids.includes(thread.id) ? { ...thread, draft: null } : thread)),
    );
    toast({
      message: ids.length > 1 ? `${ids.length} rascunhos descartados` : 'Rascunho descartado',
      undo: () => threadMemory.set(() => before),
    });
  };
  /** A new conversation, sent or kept as a draft. */
  const start = (draft: MockDraft, keep: boolean) => {
    threadMemory.set((now) => [
      ...now,
      {
        id: crypto.randomUUID(),
        channel,
        subject: draft.subject,
        unread: false,
        archived: false,
        projectId: null,
        messages: keep ? [] : [messageOf(draft)],
        draft: keep ? draft : null,
      },
    ]);
    setMessage(null);
    setWriting(false);
    toast({ message: keep ? 'Rascunho salvo' : 'Mensagem enviada' });
  };
  const near = (step: 1 | -1) => {
    const line = index < 0 ? undefined : lines[index + step];
    return line ? () => opened.open(line.thread.id) : null;
  };

  return (
    <div data-slot="list-screen" className="@container flex h-full min-h-0 flex-col">
      <header className="flex min-h-[59px] shrink-0 items-center gap-4 px-5 pt-[15px] pb-2.5 max-sm:gap-2 max-sm:px-2">
        <h1 className="text-base font-normal max-lg:sr-only">Mensagens</h1>
        <div role="group" aria-label="Canal" className="flex items-center gap-1">
          {channels.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              aria-pressed={channel === key}
              onClick={() => goTo(() => setChannel(key))}
              className={cn(
                'rounded-pill text-body border-line focus-visible:ring-ring inline-flex h-7.5 items-center gap-1.5 border px-3 whitespace-nowrap outline-none focus-visible:ring-2 max-sm:px-2.5',
                channel === key
                  ? 'bg-surface-subtle'
                  : 'text-ink-tertiary hover:text-ink hover:bg-muted',
              )}
            >
              <Icon aria-hidden className="size-3.5 max-[430px]:hidden" />
              {label}
            </button>
          ))}
        </div>
        <Button size="sm" className="ml-auto" onClick={() => setWriting(true)}>
          <SquarePen aria-hidden />
          {message ? 'Continuar mensagem' : 'Nova mensagem'}
        </Button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col px-2.5">
        <div className="bg-surface-subtle flex flex-wrap items-start rounded-t-xl pl-2">
          <div className="flex h-12 items-center">
            <FolderSelect value={folder} onChange={(next) => goTo(() => setFolder(next))} />
          </div>
          <div className="min-w-0 flex-1 basis-44">
            <FilterBar
              title="Filtrar mensagens"
              conditions={conditions}
              rules={rules}
              onChange={(next) => {
                setChosen(new Set());
                setRules(next);
              }}
            />
          </div>
        </div>
        <div className="bg-surface-subtle flex min-h-0 flex-1 flex-col rounded-b-xl px-1 pb-1">
          <div
            {...reading}
            className="bg-surface @container flex min-h-0 flex-1 flex-col overflow-y-auto rounded-lg p-1.5 outline-none"
          >
            {lines.length > 0 ? (
              <MailList
                lines={lines}
                folder={folder}
                today={today}
                selectedId={open?.id ?? null}
                checked={chosen}
                onCheck={(id, value) => {
                  const next = new Set(chosen);
                  if (value) next.add(id);
                  else next.delete(id);
                  setChosen(next);
                }}
                onOpen={opened.open}
                onArchive={archive}
                onRead={read}
              />
            ) : rules.length > 0 ? (
              <EmptyState
                className="m-auto"
                icon={FilterX}
                title="Nenhuma conversa com estes filtros"
                action={
                  <Button variant="outline" onClick={() => setRules([])}>
                    Limpar filtros
                  </Button>
                }
              >
                Remova ou ajuste os filtros para ver mais conversas.
              </EmptyState>
            ) : (
              <EmptyState className="m-auto" icon={icon} title={empty}>
                {hint}
              </EmptyState>
            )}
          </div>
        </div>
      </div>
      <SelectionBar
        count={checked.length}
        onClear={() => setChosen(new Set())}
        all={
          checked.length < lines.length
            ? {
                label: 'Selecionar todas',
                busy: false,
                onClick: () => setChosen(new Set(lines.map(({ thread }) => thread.id))),
              }
            : undefined
        }
      >
        {folder === 'drafts' ? (
          <SelectionAction
            icon={Trash2}
            label="Descartar rascunhos"
            onClick={() => discard(checkedIds)}
          />
        ) : (
          <>
            <SelectionAction
              icon={putAway ? ArchiveRestore : Archive}
              label={putAway ? 'Mover para a caixa de entrada' : 'Arquivar'}
              onClick={() => archive(checkedIds, !putAway)}
            />
            <SelectionAction
              icon={allRead ? Mail : MailOpen}
              label={readLabel(!allRead)}
              onClick={() => read(checkedIds, !allRead)}
            />
          </>
        )}
      </SelectionBar>
      {open && (
        <MailPanel
          thread={open}
          today={today}
          onClose={() => opened.open(null)}
          onPrevious={near(-1)}
          onNext={near(1)}
          onArchive={() => archive([open.id], !open.archived)}
          onUnread={() => {
            opened.open(null);
            read([open.id], false);
          }}
          onDraft={(draft) =>
            draft || !isDrafting(open) ? change([open.id], { draft }) : discard([open.id])
          }
          onSend={(draft) => {
            change([open.id], {
              messages: [...open.messages, messageOf(draft)],
              draft: null,
              ...(!open.messages.length && { subject: draft.subject }),
            });
            toast({ message: 'Mensagem enviada' });
          }}
          onSave={(draft) => {
            change([open.id], { draft: { ...draft, ...rightNow() } });
            opened.open(null);
            toast({ message: 'Rascunho salvo' });
          }}
        />
      )}
      {writing && (
        <MessageWindow
          draft={message ?? newDraft()}
          onChange={setMessage}
          onClose={() => setWriting(false)}
          onSend={(draft) => start(draft, false)}
          onSave={(draft) => start(draft, true)}
        />
      )}
    </div>
  );
}
