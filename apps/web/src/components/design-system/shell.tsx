'use client';

import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BrandLogo } from '@/components/brand-logo';
import { NavItem } from '@/components/layout/nav-item';
import { ThemePicker } from '@/components/layout/theme-picker';
import { ToastProvider } from '@/components/layout/toast-provider';
import { useCompact, useSidebarReady } from '@/components/layout/use-sidebar';
import { appHome } from '@/lib/access';
import { cn } from '@/lib/utils';
import { sectionGroups, sectionIds, type SectionId } from './sections';

/** The section being read: the last one whose top went past the upper part of the window. */
function useCurrentSection(): SectionId {
  const [current, setCurrent] = useState<SectionId>(sectionIds[0]!);
  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      const { scrollHeight, clientHeight, scrollTop } = document.documentElement;
      const atEnd = scrollTop > 0 && scrollTop + clientHeight >= scrollHeight - 2;
      const passed = sectionIds.filter(
        (id) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= 120,
      );
      setCurrent((atEnd ? sectionIds.at(-1) : passed.at(-1)) ?? sectionIds[0]!);
    };
    const later = () => (frame ||= requestAnimationFrame(read));
    read();
    window.addEventListener('scroll', later, { passive: true });
    window.addEventListener('resize', later);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', later);
      window.removeEventListener('resize', later);
    };
  }, []);
  return current;
}

/** The page of the design system has no session and no data: an index, the theme and the content. */
export function DesignSystemShell({ children }: { children: ReactNode }) {
  const compact = useCompact();
  const ready = useSidebarReady();
  const current = useCurrentSection();
  const index = useRef<HTMLElement>(null);

  // The index follows the page, without moving the page.
  useEffect(() => {
    const nav = index.current;
    const item = nav?.querySelector<HTMLElement>('[aria-current]');
    if (!nav || !item) return;
    const { top, bottom } = item.getBoundingClientRect();
    const frame = nav.getBoundingClientRect();
    if (top < frame.top) nav.scrollTop -= frame.top - top + 40;
    else if (bottom > frame.bottom) nav.scrollTop += bottom - frame.bottom + 40;
  }, [current]);

  return (
    <ToastProvider>
      <div className="bg-background flex min-h-dvh gap-1.5 pl-1.5">
        <aside
          data-slot="sidebar"
          data-settings-menu=""
          data-ready={ready || undefined}
          data-collapsed={compact ? 'true' : undefined}
          className={cn(
            'bg-sidebar text-sidebar-foreground shadow-panel sticky top-1.5 z-30 my-1.5 flex h-[calc(100dvh-12px)] shrink-0 flex-col rounded-xl',
            compact ? 'w-12' : 'w-[220px]',
          )}
        >
          <div className="flex shrink-0 flex-col gap-1 px-2 pt-[9px] pb-4">
            <div className="flex h-[34px] items-center gap-1.5 overflow-hidden">
              <BrandLogo
                className="gap-0.5"
                markClassName="w-9"
                nameClassName="sidebar-label text-[17px]"
              />
              <span className="sidebar-label bg-surface-sunken text-ink-soft rounded-pill inline-flex h-[18px] shrink-0 items-center px-1.5 text-[10px] font-medium">
                Template
              </span>
            </div>
            <Link
              href={appHome}
              title={compact ? 'Voltar ao app' : undefined}
              className="hover:bg-surface-subtle hover:text-ink focus-visible:ring-ring flex h-7.5 items-center gap-2 overflow-hidden rounded-lg px-2 outline-none focus-visible:ring-2 pointer-coarse:h-10"
            >
              <ArrowLeft className="text-ink-tertiary size-4 shrink-0" aria-hidden="true" />
              <span className="sidebar-label whitespace-nowrap">Voltar ao app</span>
            </Link>
          </div>
          <nav
            ref={index}
            aria-label="Seções do design system"
            className="relative min-h-0 flex-1 space-y-4 overflow-x-hidden overflow-y-auto px-2 pb-4"
          >
            {sectionGroups.map(({ name, items }) => (
              <div key={name}>
                <p
                  className={cn(
                    'text-ink-tertiary mb-1.5 px-2 text-[11px] leading-4 font-medium tracking-[0.04em] uppercase',
                    compact && 'sr-only',
                  )}
                >
                  {name}
                </p>
                <ul aria-label={name} className="flex flex-col gap-0.5">
                  {items.map(({ id, label, icon }) => (
                    <li key={id}>
                      <NavItem
                        href={`#${id}`}
                        label={label}
                        icon={icon}
                        active={id === current}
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
        <main className="min-w-0 flex-1">
          <div className="mx-auto w-full max-w-[1080px] space-y-16 px-8 py-10 max-sm:px-2 max-sm:py-6">
            {children}
          </div>
        </main>
      </div>
    </ToastProvider>
  );
}
