import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { NameAvatar } from '@/components/base/name-avatar';
import { RelationName, type Lookup, type RecordRef } from '../fields';
import { useRecordSearch } from '../fields/use-record-search';

/** "Create from scratch", among the ids of the ones that exist. */
const SCRATCH = 'new';
const SHOWN = 8;

/**
 * The records like the one being typed, and "create from scratch" after them. The first one is
 * highlighted while the person does not choose, so that nobody creates the same record again.
 */
export function useSimilar(lookup: Lookup | undefined) {
  const listId = useId();
  const asking = useRef(false);
  const { search, typed, data, error, settled, setSearch, first } = useRecordSearch(lookup, {
    limit: SHOWN,
    skipEmpty: true,
  });
  const found = typed ? (data?.items ?? []) : [];
  const [chosenId, choose] = useState<string | null>(null);
  const order = [...found.map(({ id }) => id), SCRATCH];
  const active = chosenId && order.includes(chosenId) ? chosenId : order[0]!;
  const optionId = (id: string) => `${listId}-${id}`;
  useEffect(() => {
    document.getElementById(`${listId}-${active}`)?.scrollIntoView?.({ block: 'nearest' });
  }, [listId, active]);

  return {
    text: search,
    listId,
    optionId,
    found,
    active,
    /** The one that exists and is highlighted. Null: a new one. */
    chosen: found.find(({ id }) => id === active) ?? null,
    /** Another text has another first one. */
    setText(text: string) {
      choose(null);
      setSearch(text);
    },
    /** What is highlighted is the answer to what is typed, or was chosen by the person. */
    settled: !typed || active === chosenId || error !== null || settled,
    /** Typed faster than the answer: whether something like it exists, before creating it. */
    async exists(): Promise<boolean> {
      // Enter again while the first one waits does not create another.
      if (asking.current) return true;
      asking.current = true;
      const like = await first();
      asking.current = false;
      return !!like?.id;
    },
    inputProps: {
      role: 'combobox',
      'aria-expanded': true,
      'aria-controls': listId,
      'aria-autocomplete': 'list' as const,
      'aria-activedescendant': optionId(active),
      onKeyDown(event: KeyboardEvent) {
        const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
        if (!step) return;
        event.preventDefault();
        choose(order[(order.indexOf(active) + step + order.length) % order.length]!);
      },
    },
  };
}
type Similar = ReturnType<typeof useSimilar>;

const heading =
  'text-ink-tertiary px-0 pt-3 pb-1 text-[10px] leading-[14px] font-semibold uppercase first:pt-0';

function Option({
  similar,
  id,
  onChoose,
  children,
}: {
  similar: Similar;
  id: string;
  onChoose: () => void;
  children: ReactNode;
}) {
  return (
    <div
      role="option"
      id={similar.optionId(id)}
      aria-selected={similar.active === id}
      // The field where the person types keeps the focus.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onChoose}
      className="aria-selected:bg-surface-sunken hover:bg-hover mb-0.5 flex h-[46px] cursor-pointer items-center rounded-md px-2 text-[13px] leading-5 font-medium"
    >
      {children}
    </div>
  );
}

/** What already exists first, and creating always last. */
export function SimilarRecords({
  similar,
  title = 'Já existem',
  onChoose,
  onScratch,
  className,
}: {
  similar: Similar;
  title?: string | undefined;
  onChoose: (record: RecordRef) => void;
  onScratch: () => void;
  className?: string;
}) {
  const { found, text } = similar;
  return (
    <div
      id={similar.listId}
      role="listbox"
      aria-label="Usar um existente ou criar"
      className={className}
    >
      {found.length > 0 && (
        <p aria-hidden="true" className={heading}>
          {title}
        </p>
      )}
      {found.map((record) => (
        <Option key={record.id} similar={similar} id={record.id} onChoose={() => onChoose(record)}>
          <RelationName link={record} big />
        </Option>
      ))}
      <p aria-hidden="true" className={heading}>
        Criar novo
      </p>
      <Option similar={similar} id={SCRATCH} onChoose={onScratch}>
        <NameAvatar name={text} className="mr-2 size-7.5 rounded-row text-xs" />
        <span className="truncate">{text.trim()}</span>
      </Option>
    </div>
  );
}
