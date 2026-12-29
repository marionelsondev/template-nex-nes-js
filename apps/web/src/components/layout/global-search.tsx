'use client';

import { brand } from '@app/shared/web';
import { Search } from 'lucide-react';
import { useEffect, useEffectEvent, useState } from 'react';
import { lazyOnIdle } from '@/lib/lazy';
import { plainKey } from '@/lib/plain-key';
import { cn } from '@/lib/utils';

const SearchWindow = lazyOnIdle(() => import('./search-window').then((m) => m.SearchWindow));

/** The search of the side menu: by click, by Ctrl+K anywhere and by `/` outside a text field. */
export function GlobalSearch({
  collapsed = false,
  className,
}: {
  collapsed?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    const command =
      (event.ctrlKey || event.metaKey) &&
      !event.altKey &&
      !event.shiftKey &&
      event.key.toLowerCase() === 'k';
    if (command) {
      if (event.defaultPrevented || event.isComposing) return;
      event.preventDefault();
      if (open) setOpen(false);
      else if (!document.querySelector('[role="dialog"],[role="alertdialog"]')) setOpen(true);
    } else if (plainKey(event) === '/') {
      event.preventDefault();
      setOpen(true);
    }
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  return (
    <>
      <button
        type="button"
        aria-label={`Buscar no ${brand.name}`}
        aria-keyshortcuts="/ Control+K"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={cn(
          'hover:bg-surface-subtle hover:text-ink focus-visible:ring-sidebar-ring mt-1.5 flex h-7.5 pointer-coarse:h-10 w-full shrink-0 items-center gap-2 overflow-hidden rounded-pill border border-[light-dark(var(--color-line),var(--color-tint-soft))] px-2 text-[13px] outline-none focus-visible:ring-2',
          className,
        )}
      >
        <Search aria-hidden="true" className="text-ink-tertiary size-4 shrink-0" />
        {collapsed ? null : (
          <>
            <span className="text-ink-tertiary truncate">Buscar</span>
            <kbd
              aria-hidden="true"
              className="text-ink-tertiary bg-surface-subtle ml-auto inline-flex h-[18px] shrink-0 items-center rounded-pill px-1.5 font-sans text-[11px] leading-none font-medium"
            >
              Ctrl K
            </kbd>
          </>
        )}
      </button>
      {open ? <SearchWindow onClose={() => setOpen(false)} /> : null}
    </>
  );
}
