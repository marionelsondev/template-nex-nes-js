'use client';

import { PanelLeft } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useId, useState } from 'react';
import { brand } from '@app/shared/web';
import { AccountMenu } from '@/components/account-menu';
import { BrandLogo } from '@/components/brand-logo';
import { GlobalSearch } from '@/components/layout/global-search';
import { isNavActive, navSections } from '@/components/layout/nav-config';
import { NavItem, type NavCounter } from '@/components/layout/nav-item';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { appHome } from '@/lib/access';
import { cn } from '@/lib/utils';
import { pendingTasks } from '@/mock/tasks';

const counters: Record<string, NavCounter> = {
  '/tasks': { value: pendingTasks, label: `${pendingTasks} tarefas atrasadas ou para hoje` },
};

/** The side menu. Collapsed it shows only icons, and opens over the page while the mouse is on it. */
export function Sidebar({
  collapsed: minimized = false,
  compact = false,
  onToggle,
}: {
  /** Only icons, with the name of each item in the hint and for the screen reader. */
  collapsed?: boolean;
  /** A narrow window: it opens by the button, not by the mouse. */
  compact?: boolean;
  onToggle?: () => void;
}) {
  const pathname = usePathname();
  const idPrefix = useId();
  const [peek, setPeek] = useState(false);
  const preview = minimized && !compact && peek;
  const collapsed = minimized && !preview;
  const toggleLabel = preview
    ? 'Manter a barra lateral aberta'
    : collapsed
      ? 'Expandir o menu'
      : 'Recolher o menu';

  return (
    <aside
      data-slot="sidebar"
      data-preview={preview || undefined}
      onPointerEnter={(event) => {
        if (minimized && !compact && event.pointerType !== 'touch') setPeek(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType !== 'touch' && preview) setPeek(false);
      }}
      onFocusCapture={(event) => {
        if (minimized && !compact && event.target.matches(':focus-visible')) setPeek(true);
      }}
      onBlurCapture={(event) => {
        if (
          !event.currentTarget.contains(event.relatedTarget) &&
          !event.currentTarget.matches(':hover')
        )
          setPeek(false);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') setPeek(false);
      }}
      data-collapsed={collapsed ? 'true' : undefined}
      className={cn(
        'bg-sidebar text-sidebar-foreground shadow-panel sticky top-1.5 z-40 mt-1.5 ml-1.5 flex h-[calc(100dvh-12px)] shrink-0 flex-col rounded-xl px-2 pt-[9px] pb-2',
        collapsed ? 'w-12' : 'w-[220px]',
        preview && 'ring-line shadow-dialog ring-1',
      )}
    >
      <div
        className={cn(
          'relative flex shrink-0 items-center gap-1',
          collapsed && compact ? 'flex-col' : 'h-[34px] justify-between',
          collapsed && !compact && '[@media(hover:none)]:h-auto [@media(hover:none)]:flex-col',
        )}
      >
        <Link
          href={appHome}
          prefetch
          aria-label={`${brand.name}, início`}
          className="focus-visible:ring-sidebar-ring -mx-0.5 flex h-7.5 pointer-coarse:-my-[5px] pointer-coarse:h-10 max-w-[calc(100%+4px)] min-w-0 items-center gap-1.5 overflow-hidden rounded-md outline-none focus-visible:ring-2"
        >
          <BrandLogo
            className="gap-0.5"
            markClassName="w-9"
            nameClassName="sidebar-label text-[17px]"
          />
          {/* Remove it when this becomes a product. */}
          <span className="sidebar-label bg-surface-sunken text-ink-soft rounded-pill inline-flex h-[18px] shrink-0 items-center px-1.5 text-[10px] font-medium">
            Template
          </span>
        </Link>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label={toggleLabel}
                aria-expanded={!minimized}
                onClick={() => {
                  setPeek(false);
                  onToggle?.();
                }}
                className={cn(
                  'text-ink-tertiary hover:bg-surface-subtle hover:text-ink focus-visible:ring-ring grid size-7.5 place-items-center rounded-md outline-none focus-visible:ring-2',
                  'shrink-0',
                  !compact && 'sidebar-toggle',
                )}
              >
                <PanelLeft aria-hidden="true" className="size-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={10}>
              {toggleLabel}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
      <GlobalSearch collapsed={collapsed} />

      <nav aria-label="Navegação principal" className="mt-2 flex min-h-0 flex-1 flex-col">
        {navSections.map((section, index) => {
          const labelId = `${idPrefix}-${index}`;
          return (
            <div
              key={section.label}
              className={
                index === 0
                  ? 'min-h-0 flex-1 overflow-x-hidden overflow-y-auto'
                  : cn('mt-2 shrink-0', !collapsed && 'pr-9')
              }
            >
              <p id={labelId} className="sr-only">
                {section.label}
              </p>
              <ul aria-labelledby={labelId} className="flex flex-col gap-0.5">
                {section.items.map((item) => (
                  <li key={item.href} className="relative">
                    <NavItem
                      href={item.href}
                      label={item.label}
                      icon={item.icon}
                      active={isNavActive(pathname, item.href)}
                      counter={counters[item.href]}
                      collapsed={collapsed}
                    />
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </nav>
      <div
        className={
          collapsed
            ? 'mt-2 flex flex-col items-center gap-2'
            : 'absolute right-2 bottom-2 pointer-coarse:bottom-[13px]'
        }
      >
        <AccountMenu />
        {collapsed && (
          // The pill beside the logo is hidden in the rail. Remove both together.
          <span
            aria-hidden="true"
            className="bg-surface-sunken text-ink-soft rounded-pill -mx-1.5 inline-flex h-4 items-center px-1 text-[9px] font-medium"
          >
            Template
          </span>
        )}
      </div>
    </aside>
  );
}
