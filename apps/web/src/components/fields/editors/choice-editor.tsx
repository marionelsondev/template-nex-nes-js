import { useState } from 'react';
import { Command, CommandItem, CommandList } from '@/components/ui/command';
import { matches } from '@/lib/matches';
import { markIcons, toneTint } from '../tones';
import type { RecordChoice, RecordField } from '../types';
import { ChoiceChip } from '../value-parts';
import { keepSearch, optionStyle, RemoveButton, SearchLine } from './list-parts';
import type { EditorProps } from './types';
import { useHighlighted } from './use-highlighted';

/** What can be chosen now: what is still offered, and what is already chosen. */
const offeredChoices = ({ choices = [] }: RecordField, chosen: string[]): RecordChoice[] =>
  choices.filter(({ id, isActive }) => isActive !== false || chosen.includes(id));
const chosenIds = (draft: unknown): string[] =>
  Array.isArray(draft) ? (draft as string[]) : typeof draft === 'string' ? [draft] : [];

/** In the list, the icon by itself is enough. */
function Option({ choice }: { choice: RecordChoice }) {
  const Icon = choice.icon && markIcons[choice.icon];
  if (!Icon) return <ChoiceChip choice={choice} />;
  return (
    <>
      <Icon
        aria-hidden
        style={{ color: toneTint(choice.color ?? 'slate') }}
        className="size-4 shrink-0"
      />
      <span className="truncate">{choice.label}</span>
    </>
  );
}

/** One option, or several, which stay open until the person leaves. */
export function ChoiceEditor({ field, draft, onDraft, onPick, typed, problem }: EditorProps) {
  const [search, setSearch] = useState(typed);
  const many = field.type === 'choices';
  const chosen = chosenIds(draft);
  const all = offeredChoices(field, chosen);
  const options = all.filter(
    ({ id, label }) => matches(label, search) && !(many && chosen.includes(id)),
  );
  const { active, moved, walk } = useHighlighted(
    options.map(({ id }) => id),
    // Before anything is typed, the one already chosen is the one that Enter keeps.
    !search.trim() && options.some(({ id }) => id === chosen[0]) ? chosen[0] : options[0]?.id,
  );
  const current = chosen.flatMap((id) => field.choices?.find((choice) => choice.id === id) ?? []);
  const remove = (id: string) =>
    many ? onDraft(chosen.filter((other) => other !== id)) : onPick(null);

  return (
    <Command
      shouldFilter={false}
      label={field.label}
      value={active}
      onValueChange={walk}
      className="bg-transparent"
    >
      {current.length > 0 && (
        <div className="text-small text-ink flex min-h-9 flex-wrap items-center gap-1 px-2.5 py-[5px] font-medium">
          {current.map((choice) => (
            <ChoiceChip key={choice.id} choice={choice}>
              {(many || !field.required) && (
                <RemoveButton label={`Remover ${choice.label}`} onClick={() => remove(choice.id)} />
              )}
            </ChoiceChip>
          ))}
        </div>
      )}
      <SearchLine
        problem={problem}
        value={search}
        onValueChange={setSearch}
        placeholder="Buscar opções"
        onKeyDown={(event) => {
          if (event.key === 'Tab' && active && (moved || search.trim())) {
            event.preventDefault();
            const exit = event.shiftKey ? 'previous' : 'next';
            return onPick(many ? [...chosen, active] : active, exit);
          }
          const last = chosen.at(-1);
          if (event.key !== 'Backspace' || search || !last || field.required) return;
          event.preventDefault();
          remove(last);
        }}
      />
      <CommandList className="max-h-[232px] p-[5px]">
        {options.map((choice) => (
          <CommandItem
            key={choice.id}
            value={choice.id}
            className={optionStyle}
            onMouseDown={keepSearch}
            onSelect={() => {
              if (!many) return onPick(choice.id);
              setSearch('');
              onDraft([...chosen, choice.id]);
            }}
          >
            <Option choice={choice} />
          </CommandItem>
        ))}
        {options.length === 0 && (
          <p role="status" className="text-ink-tertiary px-[5px] py-1.5 text-small">
            Nenhuma opção
          </p>
        )}
      </CommandList>
    </Command>
  );
}
