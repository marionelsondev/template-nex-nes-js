'use client';

import { Table } from 'lucide-react';
import { cn } from '@/lib/utils';
import { focusRing } from '../fields/menu';

export type Layout = 'grid' | 'board';

function LayoutIcon({ layout }: { layout: Layout }) {
  return layout === 'grid' ? (
    <Table aria-hidden className="text-list-table! size-3.5 shrink-0" />
  ) : (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      className="text-list-board size-3.5 shrink-0"
    >
      <rect x="5" y="4" width="6" height="16" rx="2" />
      <rect x="15" y="4" width="6" height="11" rx="2" />
    </svg>
  );
}

/** Shows the same records as a table or as a board. */
export function LayoutSwitch({
  value,
  onChange,
  inWindow = false,
}: {
  value: Layout;
  onChange: (layout: Layout) => void;
  /** A window is darker than a menu, and so is what is in it. */
  inWindow?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label="Formato"
      className={cn(
        'flex h-[42px] shrink-0 items-stretch gap-2 rounded-lg p-1',
        inWindow ? 'bg-surface-subtle' : 'bg-surface-sunken',
      )}
    >
      {(['grid', 'board'] as const).map((layout) => (
        <button
          key={layout}
          type="button"
          data-menu-item
          aria-pressed={value === layout}
          onClick={() => onChange(layout)}
          className={cn(
            'text-ink-tertiary flex flex-1 items-center justify-center gap-2 rounded-md px-2 text-[13px] font-medium opacity-80 transition-[background-color,color,opacity] duration-200',
            focusRing,
            value === layout && [
              'text-ink shadow-tab opacity-100',
              inWindow
                ? 'bg-control-raised'
                : 'bg-[light-dark(var(--color-control-raised),var(--color-menu-active))]',
            ],
          )}
        >
          <LayoutIcon layout={layout} />
          {layout === 'grid' ? 'Tabela' : 'Quadro'}
        </button>
      ))}
    </div>
  );
}
