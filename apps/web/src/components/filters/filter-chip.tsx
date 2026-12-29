'use client';

import { Check, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { NameAvatar } from '@/components/base/name-avatar';
import {
  Command,
  CommandList,
  CommandItem,
  CommandInput,
  CommandEmpty,
} from '@/components/ui/command';
import { menuItem } from './filter-menu';

export type Choice = {
  value: string;
  label: string;
  /** The person it is about. */
  avatar?: { id: string; name: string };
};
function ChoiceLabel({ choice }: { choice: Choice }) {
  return (
    <>
      {choice.avatar && (
        <NameAvatar
          name={choice.avatar.name}
          seed={choice.avatar.id}
          className="size-4 rounded-[6px] text-[9px]"
        />
      )}
      <span className="truncate">{choice.label}</span>
    </>
  );
}

export function FilterOptions({
  filter,
  close,
}: {
  filter: { options: Choice[]; value: string; change: (value: string) => void };
  close: () => void;
}) {
  return (
    <Command className="bg-transparent">
      <CommandInput autoFocus placeholder="Pesquisar" aria-label="Pesquisar" />
      <CommandList>
        <CommandEmpty>Nenhum filtro encontrado</CommandEmpty>
        {filter.options.map((option) => (
          <CommandItem
            key={option.value}
            value={option.value}
            keywords={[option.label, option.avatar?.name ?? '']}
            className={menuItem}
            onSelect={() => {
              close();
              filter.change(option.value);
            }}
          >
            <ChoiceLabel choice={option} />
            {filter.value === option.value && <Check className="ml-auto" />}
          </CommandItem>
        ))}
      </CommandList>
    </Command>
  );
}

export function FilterChip({
  label,
  onRemove,
  children,
}: {
  label: string;
  /** Without it, the chip says something that always applies. */
  onRemove?: () => void;
  children: ReactNode;
}) {
  const remove = `Remover filtro de ${label}`;
  return (
    <div className="flex h-[31px] pointer-coarse:h-[42px] max-w-full min-w-0 items-stretch overflow-hidden rounded-pill border border-line bg-surface-subtle text-body font-normal text-ink">
      {children}
      {onRemove ? (
        <button
          type="button"
          title={remove}
          aria-label={remove}
          className="flex w-6 shrink-0 pointer-coarse:w-[42px] items-center justify-center pr-1 text-ink-tertiary hover:bg-selection hover:text-ink focus-visible:outline-offset-[-2px]"
          onClick={onRemove}
        >
          <X className="size-3" />
        </button>
      ) : null}
    </div>
  );
}
