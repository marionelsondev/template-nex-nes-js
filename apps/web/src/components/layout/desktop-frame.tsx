'use client';

import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { OfflineNotice } from '@/components/layout/offline-notice';
import { Sidebar } from '@/components/layout/sidebar';
import { Topbar } from '@/components/layout/topbar';
import { useCompact, useSidebarCollapsed, useSidebarReady } from '@/components/layout/use-sidebar';
import { SettingsShell } from '@/components/settings/settings-shell';
import { appHome } from '@/lib/access';

/** Screens that draw their own header, with tabs and actions, in the place of the top bar. */
const OWN_HEADER = /^\/(board|inbox|tasks|records|groups)(\/|$)/;

/** The menu and the page, side by side. The settings have a menu of their own. */
export function DesktopFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const settings = pathname === '/settings' || pathname.startsWith('/settings/');
  /** Where "Voltar ao app" leads. */
  const [last, setLast] = useState(settings ? appHome : pathname);
  if (!settings && last !== pathname) setLast(pathname);

  const [collapsed, toggleCollapsed] = useSidebarCollapsed();
  const compact = useCompact();
  const ready = useSidebarReady();
  /** In a narrow window: open over this screen. The next one starts with it closed. */
  const [openOver, setOpenOver] = useState<string | null>(null);
  const expanded = openOver === pathname;

  const isHome = pathname === appHome;
  const ownHeader = OWN_HEADER.test(pathname);

  return (
    <>
      {settings ? (
        <SettingsShell backHref={last} compact={compact} ready={ready}>
          {children}
        </SettingsShell>
      ) : (
        <div className="bg-background flex h-dvh overflow-clip">
          <div
            data-sidebar-rail=""
            data-ready={ready || undefined}
            className={
              compact || collapsed
                ? 'relative z-40 w-[54px] shrink-0'
                : 'relative z-40 w-[226px] shrink-0'
            }
          >
            <Sidebar
              compact={compact}
              collapsed={compact ? !expanded : collapsed}
              onToggle={compact ? () => setOpenOver(expanded ? null : pathname) : toggleCollapsed}
            />
          </div>
          <div aria-hidden="true" className="sidebar-shade" />
          <div data-slot="page" className="relative flex min-h-0 min-w-0 flex-1 flex-col">
            {!isHome && !ownHeader && <Topbar />}
            <div
              className={
                isHome
                  ? 'flex min-h-0 flex-1 flex-col p-1.5'
                  : ownHeader
                    ? 'flex min-h-0 flex-1 flex-col px-2 pb-1.5 has-data-[slot=list-screen]:px-0'
                    : 'flex min-h-0 flex-1 flex-col px-2.5 pb-1.5'
              }
            >
              <main className="relative min-h-0 min-w-0 flex-1 overflow-y-auto">{children}</main>
            </div>
          </div>
        </div>
      )}
      <OfflineNotice />
    </>
  );
}
