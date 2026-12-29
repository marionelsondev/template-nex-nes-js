'use client';

import { useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** A part of a panel that its title folds. */
export function Section({
  title,
  count,
  children,
}: {
  title: string;
  count?: number;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(true);
  return (
    <section aria-label={title}>
      <header className="flex min-h-[26px] items-center gap-2">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="text-ink hover:bg-hover focus-visible:ring-ring mr-auto flex min-w-0 items-center gap-2 rounded-xl px-2 py-1 text-left text-[13px] leading-[18px] font-semibold transition-colors outline-none focus-visible:ring-1"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            fill="currentColor"
            className={cn(
              'text-ink-tertiary size-4 shrink-0 transition-transform',
              !open && '-rotate-90',
            )}
          >
            <path d="M4.9 5h6.2c.6 0 .9.6.6 1.1l-3.1 4.8a.7.7 0 0 1-1.2 0L4.3 6.1C4 5.6 4.3 5 4.9 5Z" />
          </svg>
          <span className="truncate">{title}</span>
          {count ? (
            <span className="text-ink-tertiary text-[11px] font-medium tabular-nums">{count}</span>
          ) : null}
        </button>
      </header>
      <div hidden={!open} className="pt-3">
        {children}
      </div>
    </section>
  );
}
