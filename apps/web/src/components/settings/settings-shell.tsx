'use client';

import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { useMe } from '@/components/access-context';
import { GlobalSearch } from '@/components/layout/global-search';
import { isNavActive } from '@/components/layout/nav-config';
import { NavItem } from '@/components/layout/nav-item';
import { ThemePicker } from '@/components/layout/theme-picker';
import { cn } from '@/lib/utils';
import { visibleSettings } from './settings-sections';

/** The settings: a menu of their own, in the place of the one of the app, and the page. */
export function SettingsShell({
  children,
  backHref,
  compact,
  ready,
}: {
  children: ReactNode;
  backHref: string;
  /** A narrow window: the menu is a rail of icons. */
  compact: boolean;
  /** False in the HTML of the server (`useSidebarReady`). */
  ready: boolean;
}) {
  const { permissions } = useMe();
  const pathname = usePathname();

  return (
    <div
      data-slot="settings-shell"
      className="bg-background flex h-dvh gap-1.5 overflow-hidden pl-1.5"
    >
      <aside
        data-slot="sidebar"
        data-settings-menu=""
        data-ready={ready || undefined}
        data-collapsed={compact ? 'true' : undefined}
        className={cn(
          'bg-sidebar text-sidebar-foreground shadow-panel sticky top-1.5 z-40 my-1.5 flex h-[calc(100dvh-12px)] shrink-0 flex-col rounded-xl',
          compact ? 'w-12' : 'w-[220px]',
        )}
      >
        <div className="flex shrink-0 flex-col gap-1 px-2 pt-2 pb-6">
          <Link
            href={backHref}
            title={compact ? 'Voltar ao app' : undefined}
            className="hover:bg-surface-subtle hover:text-ink focus-visible:ring-ring flex h-7.5 items-center gap-2 overflow-hidden rounded-lg px-2 outline-none focus-visible:ring-2"
          >
            <ArrowLeft className="text-ink-tertiary size-4 shrink-0" aria-hidden="true" />
            <span className="sidebar-label whitespace-nowrap">Voltar ao app</span>
          </Link>
          <GlobalSearch className="mt-0" collapsed={compact} />
        </div>
        <nav
          aria-label="Configurações"
          className="relative min-h-0 flex-1 space-y-5 overflow-x-hidden overflow-y-auto px-2 pb-4"
        >
          {visibleSettings(permissions).map(({ name, items }) => (
            <div key={name}>
              <p
                className={cn(
                  'text-ink-tertiary mb-1.5 px-2 text-[11px] leading-4 font-medium tracking-[0.04em] whitespace-nowrap uppercase',
                  compact && 'sr-only',
                )}
              >
                {name}
              </p>
              <ul aria-label={name} className="flex flex-col gap-0.5">
                {items.map(({ href, label, icon }) => (
                  <li key={href}>
                    <NavItem
                      href={href}
                      label={label}
                      icon={icon}
                      active={
                        href === '/settings' ? pathname === href : isNavActive(pathname, href)
                      }
                      collapsed={compact}
                    />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="border-line shrink-0 border-t px-2 pb-2">
          <ThemePicker collapsed={compact} />
        </div>
      </aside>
      <div data-slot="page" className="relative flex min-h-0 min-w-0 flex-1 flex-col">
        <main className="relative min-h-0 min-w-0 flex-1 overflow-y-auto">
          <div className="settings-content quiet-lines mx-auto w-full max-w-[800px] px-4 py-16 max-sm:py-6">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
