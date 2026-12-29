'use client';

import { onlineManager } from '@tanstack/react-query';
import { CloudOff } from 'lucide-react';
import { useSyncExternalStore } from 'react';

const subscribe = (listener: () => void) => onlineManager.subscribe(listener);

const useOnline = () =>
  useSyncExternalStore(
    subscribe,
    () => onlineManager.isOnline(),
    () => true,
  );

/** Over the page of the computer while there is no network: nothing moves to give it room. */
export function OfflineNotice() {
  if (useOnline()) return null;
  return (
    <p
      role="status"
      className="bg-elevated text-ink-soft shadow-popover border-line fixed top-2 left-1/2 z-50 flex h-8 -translate-x-1/2 items-center gap-2 rounded-full border px-3.5 text-xs"
    >
      <CloudOff aria-hidden="true" className="size-3.5" />
      Sem conexão. O que aparece pode estar desatualizado.
    </p>
  );
}
