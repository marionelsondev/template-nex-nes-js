'use client';

import { brand } from '@app/shared/web';
import { ArrowDown, ArrowUp, CornerDownLeft, Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useMe } from '@/components/access-context';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { searchEntries, type SearchEntry } from './search-entries';

const Key = ({ children }: { children: ReactNode }) => (
  <kbd className="border-line-normal text-ink-soft grid h-5 min-w-5 place-items-center rounded-xs border px-1 font-sans text-[11px] leading-none [&_svg]:size-3">
    {children}
  </kbd>
);

/** One field for everything. The arrow keys walk, Enter opens, Esc closes. */
export function SearchWindow({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { permissions } = useMe();
  const listboxId = useId();
  const list = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [walked, setWalked] = useState<number | null>(null);
  const text = query.trim();
  const groups = searchEntries(query, permissions);
  const entries = groups.flatMap((group) => group.entries);
  // The first one is chosen by itself only when it answers what is written.
  const active = walked ?? (text && entries.length ? 0 : -1);
  const optionId = (index: number) => `${listboxId}-${index}`;

  function open({ href }: SearchEntry) {
    onClose();
    router.push(href);
  }

  function onKeyDown(event: KeyboardEvent) {
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (step && entries.length) {
      event.preventDefault();
      const index =
        active < 0 && step < 0
          ? entries.length - 1
          : (active + step + entries.length) % entries.length;
      setWalked(index);
      const option = list.current?.querySelectorAll('[role=option]')[index];
      option?.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (entries[active]) open(entries[active]);
    }
  }

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        aria-describedby={undefined}
        showCloseButton={false}
        className="bg-elevated shadow-popover rounded-xxl h-[488px] max-w-[min(700px,calc(100vw-2rem))] text-[13px]"
      >
        <DialogTitle className="sr-only">Pesquisar</DialogTitle>
        <div role="search" className="border-line relative shrink-0 border-b">
          <Search
            aria-hidden="true"
            className="text-ink-tertiary pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2"
          />
          <input
            data-autofocus=""
            role="combobox"
            aria-label={`Buscar no ${brand.name}`}
            aria-expanded
            aria-controls={listboxId}
            aria-activedescendant={active >= 0 ? optionId(active) : undefined}
            aria-autocomplete="list"
            autoComplete="off"
            spellCheck={false}
            placeholder="Buscar registros, grupos, tarefas e páginas"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setWalked(null);
              list.current?.scrollTo?.({ top: 0 });
            }}
            onKeyDown={onKeyDown}
            className="placeholder:text-ink-tertiary h-[54px] w-full bg-transparent pr-4 pl-10 text-[16px] outline-none"
          />
        </div>
        <div ref={list} className="min-h-0 flex-1 overflow-y-auto px-4 pt-1 pb-3">
          {entries.length ? null : (
            <p role="status" className="text-ink-tertiary px-2 pt-3 pb-1">
              Nenhum resultado para “{text}”.
            </p>
          )}
          <div id={listboxId} role="listbox" aria-label="Resultados da busca">
            {groups.map((group) => (
              <div key={group.id} role="group" aria-labelledby={`${listboxId}-${group.id}`}>
                <p
                  id={`${listboxId}-${group.id}`}
                  className="text-ink-tertiary px-2 pt-3 pb-1.5 text-[10px] leading-3.5 font-semibold tracking-[0.04em] uppercase"
                >
                  {group.label}
                </p>
                {group.entries.map((entry) => {
                  const index = entries.indexOf(entry);
                  return (
                    <div
                      key={entry.href}
                      id={optionId(index)}
                      role="option"
                      aria-selected={index === active}
                      // The focus stays in the field.
                      onMouseDown={(event) => event.preventDefault()}
                      onMouseMove={() => {
                        if (index !== active) setWalked(index);
                      }}
                      onClick={() => open(entry)}
                      className="aria-selected:bg-surface-sunken [&>svg]:text-ink-soft mb-0.5 flex h-9 cursor-pointer items-center gap-2.5 rounded-lg px-2 [&>svg]:size-4 [&>svg]:shrink-0"
                    >
                      {entry.icon}
                      <span className={cn('truncate font-medium', entry.detail && 'max-w-[60%]')}>
                        {entry.title}
                      </span>
                      {entry.detail ? (
                        <span className="text-ink-tertiary min-w-0 truncate">{entry.detail}</span>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
        <footer
          aria-hidden="true"
          className="bg-surface-sunken text-ink-soft border-line flex h-10 shrink-0 items-center gap-5 border-t px-4 text-[12px]"
        >
          <span className="flex items-center gap-1.5">
            <Key>
              <ArrowUp />
            </Key>
            <Key>
              <ArrowDown />
            </Key>
            Navegar
          </span>
          <span className="flex items-center gap-1.5">
            <Key>
              <CornerDownLeft />
            </Key>
            Abrir
          </span>
          <span className="flex items-center gap-1.5">
            <Key>Esc</Key>
            Fechar
          </span>
        </footer>
      </DialogContent>
    </Dialog>
  );
}
