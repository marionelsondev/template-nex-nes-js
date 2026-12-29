import { Check, Plus } from 'lucide-react';
import { useEffect, useRef, type KeyboardEvent } from 'react';
import { Command, CommandItem, CommandList } from '@/components/ui/command';
import { Skeleton } from '@/components/ui/skeleton';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { cn } from '@/lib/utils';
import type { RecordField, RecordRef } from '../types';
import { RelationName, RelationPill } from '../value-parts';
import { keepSearch, optionStyle, RemoveButton, SearchLine } from './list-parts';
import type { EditorProps } from './types';
import { useHighlighted } from './use-highlighted';
import { useLookup } from './use-lookup';

/** What is known about the record under the cursor, to be sure it is the right one. */
function Preview({
  link,
  preview,
}: {
  link: RecordRef;
  preview: NonNullable<RecordField['preview']>;
}) {
  // Walking fast through the list does not ask for every one of them.
  const settled = useDebouncedValue(link, 150);
  return (
    <section
      aria-label="Prévia"
      className="border-line w-[300px] shrink-0 overflow-hidden border-l p-4"
    >
      {preview(settled)}
    </section>
  );
}

/**
 * Another record, found by name. A preview of it is beside the list. Of several, the chosen ones
 * stay above the search, which finds them too, to be taken out.
 */
export function RelationEditor(props: EditorProps) {
  const { field, draft, problem } = props;
  const lookup = useLookup(props);
  const { search, items, marked, total, many, settled, create, chosen } = lookup;
  const options = [...[...items, ...marked].map(({ id }) => id), ...(create ? ['create'] : [])];
  // Before anything is typed, what is already chosen is the one that Enter keeps.
  const current = !search.trim() && options.find((id) => id === (many ? '' : chosen[0]?.id));
  const { active, moved, walk } = useHighlighted(options, current || options[0]);
  const isMarked = marked.find(({ id }) => id === active);
  const { preview } = field;
  const previewed = items.find(({ id }) => id === active) ?? isMarked;
  const highlighted = previewed ?? (create ? { id: '', name: create } : null);
  const canClear = !many && draft !== null && !field.required;
  // Of a long list, the one that just came in is the one to see.
  const pills = useRef<HTMLDivElement>(null);
  const count = useRef(chosen.length);
  useEffect(() => {
    if (chosen.length > count.current && pills.current)
      pills.current.scrollTop = pills.current.scrollHeight;
    count.current = chosen.length;
  }, [chosen.length]);

  function unmark(link: RecordRef) {
    lookup.remove(link);
    lookup.setSearch('');
  }
  const row = (item: RecordRef, onSelect: () => void, isChosen = false) => (
    <CommandItem
      key={item.id}
      value={item.id}
      onSelect={onSelect}
      onMouseDown={keepSearch}
      aria-label={isChosen ? `Desmarcar ${item.name}` : undefined}
      className={cn(optionStyle, 'h-[46px] data-[selected=true]:bg-tint-soft')}
    >
      <RelationName link={item} big />
      {isChosen && <Check aria-hidden className="text-ink-soft ml-auto size-4 shrink-0" />}
    </CommandItem>
  );

  function onKeyDown(event: KeyboardEvent) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Backspace' && !search && !field.required) return void lookup.removeLast();
    // The Tab key only passes by who neither typed nor walked.
    const tab = event.key === 'Tab' && (moved || search.trim() !== '');
    if (event.key !== 'Enter' && !tab) return;
    const exit = !tab ? 'stay' : event.shiftKey ? 'previous' : 'next';
    // Until the answer comes, the list still is the one of the text before.
    if (!settled) void lookup.chooseFirst(exit);
    else if (isMarked) {
      // On the way out, the one found stays as it is.
      if (tab) return;
      unmark(isMarked);
    } else if (highlighted) lookup.choose(highlighted, exit);
    else if (tab) return;
    event.preventDefault();
  }

  return (
    <Command
      shouldFilter={false}
      label={field.label}
      value={active}
      onValueChange={walk}
      className={cn(
        'max-h-(--radix-popper-available-height) bg-transparent',
        preview ? 'w-[600px] max-w-full' : 'h-auto w-[298px] max-[459px]:w-full',
        preview && (many ? 'h-[436px]' : 'h-[336px]'),
      )}
    >
      {many && chosen.length > 0 && (
        <div ref={pills} className="flex max-h-24 flex-wrap gap-1 overflow-y-auto px-2.5 pt-[5px]">
          {chosen.map((link) => (
            <RelationPill key={link.id || link.name} link={link}>
              <RemoveButton label={`Remover ${link.name}`} onClick={() => lookup.remove(link)} />
            </RelationPill>
          ))}
        </div>
      )}
      <div className="border-line relative border-b">
        <SearchLine
          problem={problem}
          value={search}
          onValueChange={lookup.setSearch}
          aria-busy={!settled}
          placeholder={draft && !many ? 'Digite para trocar' : 'Digite para buscar'}
          className={canClear ? 'pr-9' : undefined}
          onKeyDown={onKeyDown}
        />
        {canClear && (
          <span className="absolute top-2 right-2">
            <RemoveButton label={`Limpar ${field.label}`} onClick={() => props.onPick(null)} />
          </span>
        )}
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          <CommandList className="max-h-none flex-1 p-[5px]">
            {items.length > 0 && (
              <p className="text-micro text-ink-soft px-[5px] py-1 uppercase">
                {field.foundTitle ?? 'Encontrados'}
              </p>
            )}
            {items.map((item) => row(item, () => lookup.choose(item)))}
            {marked.length > 0 && (
              <p className="text-micro text-ink-soft px-[5px] py-1 uppercase">Já escolhidos</p>
            )}
            {marked.map((item) => row(item, () => unmark(item), true))}
            {create && (
              <CommandItem
                value="create"
                onSelect={() => lookup.choose({ id: '', name: create })}
                onMouseDown={keepSearch}
                className={optionStyle}
              >
                <Plus aria-hidden className="text-ink-tertiary size-4 shrink-0" />
                <span className="truncate">{`Criar "${create}"`}</span>
              </CommandItem>
            )}
            {!settled && !lookup.error && items.length === 0 && (
              <div aria-hidden="true" className="space-y-2 p-[5px]">
                <Skeleton className="h-[38px] w-full" />
                <Skeleton className="h-[38px] w-full" />
                <Skeleton className="h-[38px] w-full" />
              </div>
            )}
            {settled && options.length === 0 && (
              <p role="status" className="text-ink-tertiary px-[5px] py-1.5 text-small">
                Nada encontrado
              </p>
            )}
            {lookup.error && (
              <p role="alert" className="text-state-error px-[5px] py-1.5 text-xs">
                {lookup.error.message}
              </p>
            )}
          </CommandList>
          {total > items.length && items.length > 0 && (
            <p className="text-ink-tertiary shrink-0 px-2.5 pb-2 text-[11px]">
              {`Mostrando ${items.length} de ${total}`}
            </p>
          )}
        </div>
        {preview && previewed && <Preview link={previewed} preview={preview} />}
      </div>
    </Command>
  );
}
