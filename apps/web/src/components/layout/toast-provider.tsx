'use client';

import { Check, TriangleAlert } from 'lucide-react';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { Toast } from '@/components/base/toast';

interface AppToast {
  message: string;
  /** It says why something was not done, and stays longer. */
  problem?: boolean | undefined;
  /** With both, the notice has a link ("Abrir"). */
  actionLabel?: string;
  actionHref?: string;
  /** The way back: the notice has "Desfazer", and stays longer. */
  undo?: (() => void) | undefined;
}

type ShowToast = (toast: AppToast) => void;

const ToastContext = createContext<ShowToast>(() => {});

/** The short notice of what was just done, which survives the change of page. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState<(AppToast & { turn: number }) | null>(null);
  const close = useCallback(() => setShown(null), []);
  const show = useCallback<ShowToast>(
    (toast) => setShown((last) => ({ ...toast, turn: (last?.turn ?? 0) + 1 })),
    [],
  );
  const Icon = shown?.problem ? TriangleAlert : Check;
  const undo = shown?.undo;
  return (
    <ToastContext value={show}>
      {children}
      {shown ? (
        <Toast
          key={shown.turn}
          message={shown.message}
          icon={<Icon aria-hidden="true" className="size-4 shrink-0" />}
          duration={undo || shown.problem ? 8000 : shown.actionHref ? 6000 : 3000}
          {...(shown.problem && { role: 'alert' })}
          {...(shown.actionLabel &&
            shown.actionHref && {
              actionLabel: shown.actionLabel,
              actionHref: shown.actionHref,
              onAction: close,
            })}
          {...(undo && {
            actionLabel: 'Desfazer',
            onAction: () => {
              undo();
              close();
            },
          })}
          onClose={close}
        />
      ) : null}
    </ToastContext>
  );
}

/** Shows a notice over whatever page comes next. Outside `ToastProvider` it shows nothing. */
export const useToast = () => useContext(ToastContext);
