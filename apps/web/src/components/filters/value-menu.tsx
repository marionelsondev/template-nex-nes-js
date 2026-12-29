'use client';

import { Search } from 'lucide-react';
import { Fragment, useState, type ReactNode } from 'react';
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { matches } from '@/lib/matches';
import { cn } from '@/lib/utils';
import { groupTitle } from '../fields/menu';
import type { Tone } from '../fields';

export interface ValueOption {
  key: string;
  /** With the group it is in: what the search reads. */
  label: string;
  name: string;
  group?: string | undefined;
  color?: Tone | undefined;
  icon?: ReactNode;
}

/** The values of a condition. What is chosen has another background, and no mark. */
export function ValueMenu({
  label,
  options,
  chosen,
  search,
  onChoose,
}: {
  label: string;
  options: readonly ValueOption[];
  chosen: readonly string[];
  search: boolean;
  onChoose: (key: string) => void;
}) {
  const [text, setText] = useState('');
  const shown = options.filter((option) => matches(option.label, text));
  return (
    <Command
      shouldFilter={false}
      label={label}
      defaultValue={chosen[0] ?? options[0]?.key ?? ''}
      // Without a search, the arrows are heard by the menu itself.
      tabIndex={search ? -1 : 0}
      className="text-ink min-h-0 rounded-none bg-transparent outline-none"
    >
      {search && (
        <div className="relative mb-1 shrink-0 [&_[data-slot=command-input-wrapper]>svg]:hidden">
          <Search
            aria-hidden
            className="text-ink-tertiary pointer-events-none absolute top-[9px] left-2 z-1 size-4"
          />
          <CommandInput
            autoFocus
            value={text}
            onValueChange={setText}
            placeholder="Pesquisar"
            aria-label="Pesquisar"
            className="bg-surface-sunken h-[34px] rounded-md pr-2 pl-[30px] text-[13px]"
          />
        </div>
      )}
      <CommandList
        label={label}
        className={cn('scroll-py-1 overscroll-contain p-0', search ? 'max-h-[236px]' : 'max-h-75')}
      >
        <CommandEmpty className="text-ink-tertiary p-2 text-[13px]">
          {text ? 'Nada encontrado' : 'Nenhuma opção'}
        </CommandEmpty>
        {shown.map((option, index) => (
          <Fragment key={option.key}>
            {option.group && option.group !== shown[index - 1]?.group && (
              <p className={cn(groupTitle, 'truncate px-[7px] pt-1.5 pb-1 leading-[14px]')}>
                {option.group}
              </p>
            )}
            <CommandItem
              value={option.key}
              onSelect={() => onChoose(option.key)}
              className={cn(
                'data-[selected=true]:bg-menu-active flex h-7.5 cursor-pointer items-center gap-2 rounded-lg px-[7px] py-0 text-[13px] font-medium [&_svg]:size-4 [&_svg]:shrink-0',
                chosen.includes(option.key) && 'bg-surface-sunken',
              )}
            >
              {option.icon}
              <span className="min-w-0 flex-1 truncate" title={option.name}>
                {option.name}
                {chosen.includes(option.key) && <span className="sr-only"> (escolhido)</span>}
              </span>
            </CommandItem>
          </Fragment>
        ))}
      </CommandList>
    </Command>
  );
}
