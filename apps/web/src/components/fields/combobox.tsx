'use client';

import { Check, ChevronDown, Search } from 'lucide-react';
import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { matches } from '@/lib/matches';
import { cn } from '@/lib/utils';

interface ComboboxOption<T extends string = string> {
  value: T;
  label: string;
  icon?: ReactNode;
  /** A short note at the end of the line. */
  badge?: string;
}

interface ComboboxBase<T extends string> {
  /** Its name, for screen readers. */
  label: string;
  options: readonly ComboboxOption<T>[];
  /** What the search says. Without it there is no search. */
  searchLabel?: string;
  /** Shown while nothing is chosen. */
  placeholder?: string;
  /** Of the list. */
  width?: number;
  disabled?: boolean;
  className?: string;
}
type ComboboxProps<T extends string> = ComboboxBase<T> &
  (
    | { multiple?: false; value: T | null; onChange: (value: T) => void }
    | { multiple: true; value: readonly T[]; onChange: (value: T[]) => void }
  );

/** The arrows walk through the options, and Enter in the search chooses the first one. */
function onKeyDown(event: KeyboardEvent<HTMLElement>) {
  const options = [
    ...event.currentTarget.querySelectorAll<HTMLButtonElement>('button[role=option]'),
  ];
  if (!options.length) return;
  const at = options.indexOf(event.target as HTMLButtonElement);
  if (event.key === 'Enter' && at < 0) {
    event.preventDefault();
    options[0]!.click();
  }
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  if (!step) return;
  event.preventDefault();
  const next = at < 0 ? (step > 0 ? 0 : options.length - 1) : at + step;
  options[(next + options.length) % options.length]!.focus();
}

/** Chooses one option, or several, which keep the list open. With or without a search. */
export function Combobox<T extends string>(props: ComboboxProps<T>) {
  const { label, options, searchLabel, placeholder = 'Escolher', width = 200 } = props;
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const isChosen = (value: T) =>
    props.multiple ? props.value.includes(value) : props.value === value;
  const chosen = options.filter(({ value }) => isChosen(value));
  const shown = options.filter((option) => matches(option.label, search));

  function changeOpen(next: boolean) {
    setOpen(next);
    setSearch('');
  }
  function choose(value: T) {
    if (props.multiple)
      return props.onChange(
        isChosen(value) ? props.value.filter((other) => other !== value) : [...props.value, value],
      );
    props.onChange(value);
    changeOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <PopoverTrigger
        disabled={props.disabled}
        aria-label={label}
        role="combobox"
        aria-expanded={open}
        className={cn(
          'border-line-normal text-ink hover:bg-selection focus:border-ink-tertiary flex h-10 w-full min-w-0 items-center justify-between gap-1.5 rounded-lg border bg-transparent px-2 text-left text-[13px] font-medium outline-none disabled:opacity-60',
          props.className,
        )}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          {chosen.length === 1 && chosen[0]!.icon}
          <span className={cn('truncate', !chosen.length && 'text-ink-tertiary')}>
            {chosen.map((option) => option.label).join(', ') || placeholder}
          </span>
        </span>
        <ChevronDown aria-hidden className="text-ink-soft size-3.5 shrink-0" />
      </PopoverTrigger>
      <PopoverContent
        aria-label={label}
        align="center"
        collisionPadding={8}
        style={{ width }}
        onKeyDown={onKeyDown}
        className="border-line flex max-h-[min(316px,var(--radix-popover-content-available-height))] max-w-[calc(100vw-16px)] flex-col rounded-2xl p-1 shadow-lg"
      >
        {searchLabel && (
          <label className="text-ink-tertiary flex h-10 shrink-0 items-center gap-2 px-2.5">
            <Search aria-hidden className="size-3.5 shrink-0" />
            <input
              autoComplete="off"
              aria-label={searchLabel}
              placeholder={searchLabel}
              value={search}
              onChange={({ target }) => setSearch(target.value)}
              className="text-ink placeholder:text-ink-tertiary min-w-0 flex-1 bg-transparent text-[13px] outline-none"
            />
          </label>
        )}
        <div
          role="listbox"
          aria-label={label}
          aria-multiselectable={props.multiple}
          className="min-h-0 space-y-0.5 overflow-y-auto overscroll-contain"
        >
          {shown.map((option) => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={isChosen(option.value)}
              onClick={() => choose(option.value)}
              className="hover:bg-selection focus-visible:bg-selection aria-selected:bg-selection flex min-h-[30px] w-full items-center gap-2 rounded-lg px-2.5 py-1 text-left text-[13px] font-medium outline-none"
            >
              {option.icon}
              <span className="min-w-0 flex-1">{option.label}</span>
              {option.badge && (
                <span className="text-ink-soft bg-surface-sunken rounded px-1.5 py-0.5 text-[10px] font-semibold">
                  {option.badge}
                </span>
              )}
              {props.multiple && isChosen(option.value) && (
                <Check aria-hidden className="size-3.5 shrink-0" />
              )}
            </button>
          ))}
          {!shown.length && (
            <p className="text-ink-tertiary py-3 text-center text-xs">Nenhum resultado</p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
