'use client';

import { useEffect, type ReactNode } from 'react';
import { DesktopFrame } from '@/components/layout/desktop-frame';
import { PageTrailProvider, ScreenTitle } from '@/components/layout/page-trail';
import { ToastProvider } from '@/components/layout/toast-provider';
import { watchFocus } from '@/lib/focus-place';

/** The frame of the app: the side menu, the top bar and the short notices, around every screen. */
export function AppShell({ children }: { children: ReactNode }) {
  useEffect(watchFocus, []);

  return (
    <PageTrailProvider>
      <ScreenTitle />
      <ToastProvider>
        <DesktopFrame>{children}</DesktopFrame>
      </ToastProvider>
    </PageTrailProvider>
  );
}
