'use client';

import { QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { createQueryClient } from '@/lib/query-client';
import { restoreTheme, syncTheme, watchSystemTheme } from '@/lib/theme';

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient);

  useLayoutEffect(restoreTheme, []);
  useEffect(watchSystemTheme, []);

  useEffect(() => {
    window.addEventListener('storage', syncTheme);
    return () => window.removeEventListener('storage', syncTheme);
  }, []);

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
