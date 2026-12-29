'use client';

import type { ComponentProps } from 'react';
import { useToast } from '@/components/layout/toast-provider';
import { cn } from '@/lib/utils';

/** Copies `text`. `name` is what the notice says was copied, when the text is long. */
export function Copy({
  text,
  name = text,
  className,
  ...props
}: Omit<ComponentProps<'button'>, 'onClick' | 'type'> & { text: string; name?: string }) {
  const toast = useToast();
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      toast({ message: `Copiado: ${name}` });
    } catch {
      toast({ message: 'Não foi possível copiar.', problem: true });
    }
  }
  return (
    <button
      type="button"
      title={`Copiar ${name}`}
      onClick={() => void copy()}
      className={cn(
        // Close to each other: the area of the finger is their own, not one around them (`touch.css`).
        'hover:text-ink focus-visible:ring-ring rounded-xs text-left outline-none before:hidden focus-visible:ring-2 pointer-coarse:min-h-10',
        className,
      )}
      {...props}
    />
  );
}
