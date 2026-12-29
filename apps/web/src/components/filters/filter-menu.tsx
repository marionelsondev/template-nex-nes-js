'use client';

import { matches } from '@/lib/matches';
import { ChevronLeft, Funnel, FunnelPlus } from 'lucide-react';
import { useState, type ComponentType, type ReactNode } from 'react';
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Button } from '@/components/ui/button';

export interface FilterField<K extends string> {
  key: K;
  label: string;
  icon: ComponentType<{ 'aria-hidden'?: boolean }>;
  count?: number;
  action?: () => void;
  fields?: FilterField<K>[];
}
export const menuItem =
  'text-body flex cursor-pointer rounded-md gap-2 h-7.5 my-0.5 px-1.5 items-center data-[selected=true]:bg-active [&_svg]:text-ink-soft [&_svg]:size-4';

export function preservePickerFocus(event: Event) {
  if (document.activeElement?.hasAttribute('data-filter-value')) {
    event.preventDefault();
    return;
  }
  const next = document.activeElement?.closest('[data-slot="popover-content"]');
  if (next && next !== event.currentTarget) event.preventDefault();
}
interface FilterMenuProps<K extends string> {
  title: string;
  fields: FilterField<K>[];
  compact?: boolean;
  children?: (field: FilterField<K>, close: () => void) => ReactNode;
  onSearchName?: ((text: string) => void) | undefined;
  /** Some of `fields` are still to come. */
  loading?: boolean;
  /** The person comes near the menu, or opens it. */
  onNear?: () => void;
}
export function FilterMenu<K extends string>({
  title,
  fields,
  compact = false,
  children,
  onSearchName,
  loading = false,
  onNear,
}: FilterMenuProps<K>) {
  const [open, setOpen] = useState(false);
  const [hint, setHint] = useState(false);
  const [path, setPath] = useState<K[]>([]);
  const [search, setSearch] = useState('');
  let options = fields;
  let parent: FilterField<K> | undefined;
  for (const key of path) {
    parent = options.find((field) => field.key === key);
    options = parent?.fields ?? [];
  }
  const text = search.trim();
  const showName = !!onSearchName && !!text && !parent;
  const found = options.filter((option) => matches(option.label, text));
  function changeOpen(value: boolean) {
    setOpen(value);
    if (value) {
      setPath([]);
      setSearch('');
    }
  }
  function select(field: FilterField<K>) {
    if (field.action) {
      changeOpen(false);
      field.action();
      return;
    }
    setSearch('');
    setPath([...path, field.key]);
  }
  const trigger = (
    <PopoverTrigger asChild>
      <Button
        variant="ghost"
        size={compact ? 'icon-sm' : 'default'}
        className={
          compact
            ? 'text-ink-tertiary hover:text-ink'
            : 'gap-[7px] rounded-lg px-2 text-body text-ink-muted hover:text-ink'
        }
        type="button"
        aria-label={title}
        onPointerEnter={onNear}
        onFocus={onNear}
        onClick={onNear}
      >
        {compact ? (
          <FunnelPlus className="size-3.5" />
        ) : (
          <>
            <Funnel className="mx-px size-3.5 text-ink-tertiary" />
            {title}
          </>
        )}
      </Button>
    </PopoverTrigger>
  );
  const back = parent && (
    <button
      type="button"
      className="hover:bg-active border-line mb-1 flex h-8 w-full shrink-0 items-center gap-2 rounded-md border-b px-1.5 text-left"
      onClick={() => {
        setPath(path.slice(0, -1));
        setSearch('');
      }}
    >
      <ChevronLeft className="size-3.5 text-ink-tertiary" />
      {parent.label}
    </button>
  );
  return (
    <Popover open={open} onOpenChange={changeOpen}>
      {compact ? (
        <TooltipProvider>
          <Tooltip open={!open && hint} onOpenChange={setHint}>
            <TooltipTrigger asChild>{trigger}</TooltipTrigger>
            <TooltipContent side="bottom" className="rounded-sm px-2 py-1">
              Adicionar mais filtros
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      ) : (
        trigger
      )}
      <PopoverContent
        onCloseAutoFocus={preservePickerFocus}
        className="w-[min(400px,calc(100vw-24px))] border-0 p-1.5 bg-elevated rounded-xl shadow-dialog"
        sideOffset={compact ? 6 : -38}
        collisionPadding={12}
      >
        {parent && !parent.fields && children ? (
          <>
            {back}
            {children(parent, () => changeOpen(false))}
          </>
        ) : (
          <Command
            key={path.join('/')}
            shouldFilter={false}
            className="bg-transparent [&_[data-slot=command-input-wrapper]]:p-0 [&_[data-slot=command-input-wrapper]>svg]:hidden"
          >
            <div className="relative shrink-0">
              <Funnel
                className="pointer-events-none absolute top-2.5 left-1.5 size-3.5 text-ink-soft"
                aria-hidden
              />
              <CommandInput
                autoFocus
                value={search}
                onValueChange={setSearch}
                placeholder={title}
                aria-label={title}
                className="h-[34px] border-0 rounded-none bg-transparent pl-7 shadow-none focus-visible:ring-0"
              />
            </div>
            <CommandList className="max-h-[min(398px,calc(var(--radix-popover-content-available-height)-48px))] p-0 overscroll-contain">
              {back}
              {!parent && found.length > 0 && (
                <p className="text-[10px] text-ink-muted px-1.5 pt-3 pb-0.5 uppercase tracking-wide font-semibold">
                  Filtrar por
                </p>
              )}
              {!showName && !loading && <CommandEmpty>Nenhum filtro encontrado</CommandEmpty>}
              {found.map((field) => (
                <CommandItem
                  key={field.key}
                  value={field.key}
                  className={menuItem}
                  onSelect={() => select(field)}
                >
                  <field.icon aria-hidden />
                  {field.label}
                  {field.count !== undefined && (
                    <span
                      aria-hidden
                      className="ml-auto mr-2 text-[11px] text-ink-soft tabular-nums"
                    >
                      {field.count}
                    </span>
                  )}
                </CommandItem>
              ))}
              {loading && !parent && (
                <p role="status" className="text-ink-tertiary px-1.5 py-2">
                  Carregando
                </p>
              )}
              {showName && (
                <>
                  <p className="text-[10px] text-ink-muted px-1.5 pt-3 pb-0.5 uppercase tracking-wide font-semibold">
                    Nome
                  </p>
                  <CommandItem
                    className={menuItem}
                    value={'name:' + text}
                    onSelect={() => {
                      changeOpen(false);
                      onSearchName(text);
                    }}
                  >
                    <span className="min-w-0 flex-1 truncate">{text}</span>
                    <span className="text-ink-tertiary shrink-0 text-[12px]">
                      Pressione Enter para buscar
                    </span>
                  </CommandItem>
                </>
              )}
            </CommandList>
          </Command>
        )}
      </PopoverContent>
    </Popover>
  );
}
