'use client';

import { ChevronLeft, Search, type LucideIcon } from 'lucide-react';
import { useState, type KeyboardEvent, type ReactNode } from 'react';
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { PopoverContent, PopoverTrigger, Popover } from '@/components/ui/popover';
import { matches } from '@/lib/matches';
import { cn } from '@/lib/utils';

export const menuSurface =
  'bg-elevated border-line text-ink shadow-panel rounded-xl border text-[13px] ring-0';
export const focusRing =
  'outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset';
/** The items of a menu made by Radix, which moves the focus with the arrows by itself. */
export const dropdownItem =
  'focus:bg-menu-active data-open:bg-menu-active h-7.5 gap-1.5 rounded-lg px-[7px] py-0 text-[13px] font-medium [&_svg]:text-ink-soft data-disabled:opacity-20';
/** The same item in a panel that has other things too (`arrowFocus`). */
export const panelItem = cn(
  'hover:bg-menu-active focus-visible:bg-menu-active flex h-7.5 w-full shrink-0 items-center gap-1.5 rounded-lg px-[7px] text-left text-[13px] font-medium [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-ink-soft',
  focusRing,
);
export const groupTitle = 'text-micro text-ink-tertiary tracking-wider uppercase';
export const toolButton = cn(
  'text-ink-tertiary hover:bg-surface-subtle hover:text-ink data-[state=open]:bg-surface-subtle data-[state=open]:text-ink grid size-8 shrink-0 place-items-center rounded-full pointer-coarse:size-10 transition-colors duration-100 ease-out disabled:opacity-30 [&_svg]:size-4',
  focusRing,
);
export const pillButton = cn(
  'flex h-7.5 shrink-0 items-center gap-1 rounded-full px-3 text-[13px] font-medium whitespace-nowrap transition-colors duration-100 ease-out [&_svg]:size-4 [&_svg]:shrink-0',
  focusRing,
);

/** The arrows walk through what the panel offers; a field and a slider keep their own keys. */
export function arrowFocus(event: KeyboardEvent<HTMLElement>) {
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  const target = event.target as HTMLElement;
  if (!step || event.defaultPrevented || target.matches('input, select, textarea')) return;
  const items = [
    ...event.currentTarget.querySelectorAll<HTMLElement>('[data-menu-item]:not(:disabled)'),
  ];
  if (!items.length) return;
  event.preventDefault();
  const at = items.indexOf(target);
  const next = at < 0 ? (step > 0 ? 0 : items.length - 1) : at + step;
  items[(next + items.length) % items.length]!.focus();
}

/** Esc leaves one page of a menu at a time (`BackRow`), and only the first one closes it. */
export function backOnEscape(event: { preventDefault: () => void }) {
  const back = document.activeElement
    ?.closest('[data-slot=popover-content]')
    ?.querySelector<HTMLElement>('[data-menu-back]');
  if (!back) return;
  event.preventDefault();
  back.click();
}

/** A round button with the panel it opens. */
export function ToolMenu({
  label,
  icon: Icon,
  className,
  children,
}: {
  label: string;
  icon: LucideIcon;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" aria-label={label} title={label} className={toolButton}>
          <Icon aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="center"
        sideOffset={10}
        collisionPadding={8}
        onEscapeKeyDown={backOnEscape}
        aria-label={label}
        className={cn(
          menuSurface,
          'flex max-h-[var(--radix-popover-content-available-height)] flex-col overflow-hidden p-0',
          className,
        )}
      >
        {children}
      </PopoverContent>
    </Popover>
  );
}

/** The top of a page inside a menu. */
export function BackRow({
  label,
  short = false,
  onBack,
}: {
  label: string;
  /** The page says its own name: the row only goes back. */
  short?: boolean;
  onBack: () => void;
}) {
  return (
    <button
      type="button"
      data-menu-item
      data-menu-back
      aria-label={`Voltar: ${label}`}
      onClick={(event) => {
        const menu = event.currentTarget.closest('[data-slot=popover-content]');
        onBack();
        // The focus goes to the line this page came from.
        requestAnimationFrame(() => {
          const items = [...(menu?.querySelectorAll<HTMLElement>('[data-menu-item]') ?? [])];
          const line = items.find((item) => item.textContent.startsWith(label));
          // A page that starts with a search already has the focus in it.
          if (line ?? !menu?.querySelector('input:focus')) (line ?? items[0])?.focus();
        });
      }}
      className={cn(panelItem, short ? 'h-7.5' : 'h-8 font-semibold')}
    >
      <ChevronLeft aria-hidden className="text-ink-tertiary!" />
      {short ? 'Voltar' : label}
    </button>
  );
}

/** What a menu does, in a drawing and a few words. */
export function MenuIntro({
  title,
  description,
  className,
  children,
}: {
  title: string;
  description: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        'bg-surface-sunken flex shrink-0 items-center gap-3.5 rounded-lg p-2.5',
        className,
      )}
    >
      <div
        aria-hidden
        className="bg-elevated flex size-[70px] shrink-0 items-center justify-center gap-2 rounded-row"
      >
        {children}
      </div>
      <div className="min-w-0">
        <h3 className="pb-1 text-base leading-[22px] font-semibold">{title}</h3>
        <p className="text-ink-tertiary text-xs">{description}</p>
      </div>
    </div>
  );
}

export interface MenuOption {
  key: string;
  label: string;
  /** Where it is, before the name. */
  path?: string | undefined;
  /** A second name, after the first. */
  detail?: string | undefined;
  icon?: ReactNode;
  end?: ReactNode;
  checked?: boolean;
}
const searchOptions = <T extends MenuOption>(options: readonly T[], text: string): T[] =>
  options.filter((option) => matches([option.path, option.label, option.detail].join(' '), text));

/** A list to search in and choose from: the arrows move, Enter chooses. */
export function MenuSearch({
  label,
  options,
  deeper,
  onChoose,
  title,
  icon: Icon = Search,
  boxed = false,
  back,
  empty,
  extra,
  height = 'max-h-[min(400px,50vh)]',
  value,
  onSearch,
}: {
  /** What the search field says. */
  label: string;
  options: readonly MenuOption[];
  /** Found only by who searches. */
  deeper?: readonly MenuOption[];
  onChoose: (key: string) => void;
  /** Name of the group of options. */
  title?: string | undefined;
  icon?: LucideIcon;
  /** The search field has a border of its own. */
  boxed?: boolean;
  back?: ReactNode;
  empty?: string | undefined;
  /** Offered after the others, with what was typed. */
  extra?: ((text: string) => MenuOption | null) | undefined;
  height?: string;
  /** Highlighted when it opens. */
  value?: string | undefined;
  /** What was typed, for who says something with it. */
  onSearch?: ((text: string) => void) | undefined;
}) {
  const [text, setText] = useState('');
  const found = searchOptions(options, text);
  if (text.trim() && deeper) found.push(...searchOptions(deeper, text));
  const last = text.trim() ? extra?.(text.trim()) : null;
  const shown = last ? [...found, last] : found;
  return (
    <Command
      shouldFilter={false}
      defaultValue={value ?? ''}
      data-boxed={boxed || undefined}
      className="text-ink min-h-0 flex-1 bg-transparent"
    >
      <div
        className={cn(
          'relative shrink-0 [&_[data-slot=command-input-wrapper]>svg]:hidden',
          boxed && 'px-2 pt-2.5 pb-1',
        )}
      >
        {!boxed && (
          <Icon
            aria-hidden
            className="text-ink-soft pointer-events-none absolute top-1/2 left-2.5 z-1 size-4 -translate-y-1/2"
          />
        )}
        <CommandInput
          autoFocus
          value={text}
          onValueChange={(next) => {
            setText(next);
            onSearch?.(next);
          }}
          placeholder={label}
          aria-label={label}
          className={
            boxed
              ? 'border-line-strong h-[39px] rounded-md border px-2.5'
              : 'placeholder:text-ink-soft h-10 pr-2.5 pl-[34px]'
          }
        />
      </div>
      <CommandList
        // The focus stays in the search, so that who chose by mouse goes on typing.
        onMouseDown={(event) => event.preventDefault()}
        className={cn('scroll-py-2 overscroll-contain p-[5px]', height)}
      >
        {back}
        {title && found.length > 0 && (
          <p className={cn(groupTitle, 'text-ink-soft px-[5px] pt-2.5 pb-1 in-data-boxed:pt-0')}>
            {title}
          </p>
        )}
        <CommandEmpty className="text-ink-tertiary p-2.5 text-[13px]">
          {empty ?? 'Nada encontrado'}
        </CommandEmpty>
        {shown.map((option) => (
          <CommandItem
            key={option.key}
            value={option.key}
            onSelect={() => onChoose(option.key)}
            className="data-[selected=true]:bg-active [&_svg]:text-ink-soft mb-0.5 flex h-7.5 cursor-pointer items-center gap-2 rounded-md px-[5px] text-[13px] font-medium in-data-boxed:mb-0 in-data-boxed:px-2.5 [&_svg]:size-4 [&_svg]:shrink-0"
          >
            {option.icon}
            <span className="min-w-0 flex-1 truncate" title={option.label}>
              {option.path && <span className="text-ink-tertiary">{option.path} → </span>}
              {option.label}
              {option.detail && (
                <span className="text-ink-tertiary font-normal"> {option.detail}</span>
              )}
              {option.checked && <span className="sr-only"> (escolhido)</span>}
            </span>
            {option.end}
          </CommandItem>
        ))}
      </CommandList>
    </Command>
  );
}
