'use client';

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { usePathname } from 'next/navigation';
import { brand } from '@app/shared/web';
import { isNavActive, navEntries } from './nav-config';

/** A level of the trail. Without 'href', it is the current page (the last level). */
interface TrailItem {
  label: string;
  href?: string;
}

interface TrailContextValue {
  actions: HTMLDivElement | null;
  setActions: (element: HTMLDivElement | null) => void;
  trail: readonly TrailItem[];
  setTrail: (trail: readonly TrailItem[]) => void;
}

const TrailContext = createContext<TrailContextValue | null>(null);

/** Keeps the trail that the page on display stated, for the top bar to show. */
export function PageTrailProvider({ children }: { children: ReactNode }) {
  const [trail, setTrail] = useState<readonly TrailItem[]>([]);
  const [actions, setActions] = useState<HTMLDivElement | null>(null);
  const value = useMemo(() => ({ trail, setTrail, actions, setActions }), [trail, actions]);
  return <TrailContext.Provider value={value}>{children}</TrailContext.Provider>;
}

/** The actions remain under the control of the page that declared them. */
export function PageActions({ children }: { children: ReactNode }) {
  const context = useContext(TrailContext);
  return context?.actions ? createPortal(children, context.actions) : <>{children}</>;
}

export function PageActionsSlot() {
  const context = useContext(TrailContext);
  return (
    <div
      ref={context?.setActions}
      className="flex min-w-0 flex-wrap items-center justify-end gap-2 empty:hidden"
    />
  );
}

/** The current trail, to the top bar. Outside the provider, is empty. */
export function useCurrentTrail(): readonly TrailItem[] {
  return useContext(TrailContext)?.trail ?? [];
}

/** The name of the browser tab: the record or the screen that is open. */
export function ScreenTitle() {
  const pathname = usePathname();
  const current = useCurrentTrail().at(-1)?.label;
  const screen = navEntries.find(({ href }) => isNavActive(pathname, href))?.label;
  const name = current ?? screen;
  return <title>{name ? `${name} · ${brand.name}` : brand.name}</title>;
}

/**
 * Declares the path of the page (such as `usePageTrail([{ label: 'Insights' }])`). On leaving the
 * page the trail disappears. Outside the layout, as in the test of a screen, it does nothing.
 */
export function usePageTrail(items: readonly TrailItem[]): void {
  const context = useContext(TrailContext);
  const setTrail = context?.setTrail;
  // The array is usually literal (new to each render): the stable key avoids an update loop.
  const key = JSON.stringify(items);

  useEffect(() => {
    if (!setTrail) return;
    setTrail(JSON.parse(key) as TrailItem[]);
    return () => setTrail([]);
  }, [setTrail, key]);
}
