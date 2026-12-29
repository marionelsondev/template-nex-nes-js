'use client';

import { matches } from '@/lib/matches';
import type { LucideIcon } from 'lucide-react';
import { useId, useState } from 'react';
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Select,
  SelectChevron,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  selectContentClassName,
  selectTriggerClassName,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

/** Option of the selector. `value 'can be empty ("All", "No channel"). */
interface SelectOption {
  value: string;
  label: string;
  icon?: LucideIcon;
  description?: string;
  count?: number;
  disabled?: boolean;
}

interface OptionSelectProps {
  /** trigger id: the field '<label htmlFor>` points to it. */
  id?: string;
  value: string;
  onValueChange: (value: string) => void;
  options: readonly SelectOption[];
  /**
   * Searching: the list opens with a "Search" field at the top. For lists that grow with use (team
   * people, channels, products); short and fixed lists run out.
   */
  searchable?: boolean;
  /** Trigger text when `value 'does not match any option. */
  placeholder?: string;
  /** Search field text (`searchable`). */
  searchPlaceholder?: string;
  /** Text from the list when the search finds nothing (`searchable`). */
  emptyText?: string;
  size?: 'sm' | 'default';
  disabled?: boolean;
  /** Classes of trigger (width, in general: `w-full`, `min-w-40`). */
  className?: string;
  /**
   * Classes of the list. By default it has the trigger width; use when the
   * options are longer than the field (`w-96`), for none to cut out.
   */
  contentClassName?: string;
  'aria-label'?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
  /** Required field: the screen reader warns (the label asterisk is only visual). */
  'aria-required'?: boolean;
}

/**
 * Radix Select does not accept an empty value item (books it for "no choice"); the screens use the
 * void for "All" and "No ...". This value enters its place only within the component.
 */
const EMPTY = '__empty__';
const toInner = (value: string) => (value === '' ? EMPTY : value);
const toOuter = (value: string) => (value === EMPTY ? '' : value);

/**
 * The screen selector (replaces browser '<select>`): gets the options ready and warns the choice.
 * Without `searchable` is the shadcn/ui Select; with `searchable` it is the shadcn/ui (Popover +
 * Command) combobox, with the search field at the top of the list. In both the trigger has
 * `rolle="combobox'`, accepts `<label htmlFor>` and loads the chosen value in `data-value`; each
 * item loads its into `data-option-value` (that's where the tests choose, see
 * `src/test/select.ts`). It only displays: which options exist and what each choice makes is from
 * who uses (and, at the end, API).
 */
export function OptionSelect(props: OptionSelectProps) {
  return props.searchable ? <SearchableSelect {...props} /> : <PlainSelect {...props} />;
}

function PlainSelect({
  id,
  value,
  onValueChange,
  options,
  placeholder,
  size = 'default',
  disabled,
  className,
  contentClassName,
  'aria-label': ariaLabel,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
  'aria-required': ariaRequired,
}: OptionSelectProps) {
  const selected = options.find((option) => option.value === value);
  return (
    <Select
      // Value not listed: the trigger shows the placeholder instead of any item.
      value={selected ? toInner(value) : ''}
      onValueChange={(next) => onValueChange(toOuter(next))}
      disabled={disabled}
    >
      <SelectTrigger
        id={id}
        size={size}
        data-value={value}
        aria-label={ariaLabel}
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedBy}
        aria-required={ariaRequired}
        className={className}
      >
        <SelectValue placeholder={placeholder}>
          {selected?.icon ? (
            <span className="flex min-w-0 items-center gap-2">
              <selected.icon aria-hidden className="text-ink-soft size-4" />
              <span className="truncate">{selected.label}</span>
            </span>
          ) : (
            selected?.label
          )}
        </SelectValue>
      </SelectTrigger>
      <SelectContent
        className={cn(
          options.some((o) => o.icon || o.description) &&
            'bg-elevated border-line w-(--radix-select-trigger-width) rounded-xl border shadow-dialog ring-0',
          contentClassName,
        )}
      >
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={toInner(option.value)}
            disabled={option.disabled}
            data-option-value={option.value}
            className={
              option.icon || option.description
                ? 'rounded-lg px-2.5 py-1 data-[state=checked]:bg-ink/15 [&>span:last-child]:hidden'
                : undefined
            }
          >
            {option.icon || option.description ? (
              <span className="flex min-w-0 items-start gap-2">
                {option.icon && (
                  <option.icon aria-hidden className="text-ink-soft mt-0.5 size-4 shrink-0" />
                )}
                <span className="min-w-0">
                  <span className="block truncate">{option.label}</span>
                  {option.description && (
                    <span className="text-ink-soft block text-[12px] leading-4">
                      {option.description}
                    </span>
                  )}
                </span>
              </span>
            ) : (
              option.label
            )}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function SearchableSelect({
  id,
  value,
  onValueChange,
  options,
  placeholder,
  searchPlaceholder = 'Pesquisar',
  emptyText = 'Nada encontrado.',
  size = 'default',
  disabled,
  className,
  contentClassName,
  'aria-label': ariaLabel,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
  'aria-required': ariaRequired,
}: OptionSelectProps) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);

  const hasIcons = options.some((option) => option.icon);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          id={id}
          disabled={disabled}
          data-slot="select-trigger"
          data-size={size}
          data-value={value}
          data-placeholder={selected ? undefined : ''}
          aria-expanded={open}
          aria-controls={listId}
          aria-haspopup="listbox"
          aria-label={ariaLabel}
          aria-invalid={ariaInvalid}
          aria-describedby={ariaDescribedBy}
          aria-required={ariaRequired}
          className={cn(selectTriggerClassName, className)}
        >
          {selected?.icon && <selected.icon aria-hidden className="text-ink-soft size-4" />}
          <span className="min-w-0 flex-1 truncate">{selected?.label ?? placeholder}</span>
          <SelectChevron />
        </button>
      </PopoverTrigger>
      <PopoverContent
        sideOffset={4}
        collisionPadding={10}
        className={cn(
          selectContentClassName,
          'bg-elevated border-line w-(--radix-popover-trigger-width) min-w-[min(14rem,calc(100vw-20px))] max-w-[calc(100vw-20px)] max-h-(--radix-popover-content-available-height) rounded-xl border p-0 shadow-dialog ring-0',
          contentClassName,
        )}
      >
        <Command
          className="bg-transparent text-ink"
          // Accessible search field name (cmdk connects the field to this hidden label).
          label={searchPlaceholder}
          filter={(_value, search, keywords) =>
            matches((keywords ?? []).join(' '), search) ? 1 : 0
          }
          // Opens with the highlighted item chosen, such as the common selector.
          defaultValue={selected ? toInner(selected.value) : undefined}
        >
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList
            id={listId}
            className="max-h-[min(22rem,calc(var(--radix-popover-content-available-height)-3rem))] overscroll-contain p-1.5 pt-0"
            // Within a dialog, the Radix scroll lock would bar the mouse wheel in the list (it is
            // in a portal, outside the dialog): the event here and the list scrolls.
            onWheel={(event) => event.stopPropagation()}
            onTouchMove={(event) => event.stopPropagation()}
          >
            <CommandEmpty>{emptyText}</CommandEmpty>
            {options.map((option) => {
              const chosen = option.value === value;
              return (
                <CommandItem
                  key={option.value}
                  value={toInner(option.value)}
                  keywords={[option.label, option.description ?? '']}
                  disabled={option.disabled}
                  data-option-value={option.value}
                  data-chosen={chosen}
                  className="text-ink data-[selected=true]:bg-ink/10 data-[chosen=true]:bg-ink/[0.06] data-[selected=true]:data-[chosen=true]:bg-ink/15 flex min-h-7.5 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-[13px] font-normal outline-none select-none not-last:mb-0.5 data-disabled:pointer-events-none data-disabled:opacity-50"
                  onSelect={() => {
                    onValueChange(option.value);
                    setOpen(false);
                  }}
                >
                  {option.icon ? (
                    <option.icon aria-hidden className="text-ink-soft size-4 shrink-0" />
                  ) : (
                    hasIcons && <span className="size-4 shrink-0" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{option.label}</span>
                    {option.description && (
                      <span className="text-ink-soft block text-[12px] leading-4">
                        {option.description}
                      </span>
                    )}
                  </span>
                  {option.count !== undefined && (
                    <span className="text-ink-soft bg-ink/5 rounded-md px-1.5 text-[11px] tabular-nums">
                      {option.count}
                    </span>
                  )}
                </CommandItem>
              );
            })}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
