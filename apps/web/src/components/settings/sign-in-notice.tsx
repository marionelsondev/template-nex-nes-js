'use client';

import { LogIn } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { EmptyState } from '@/components/base/empty-state';
import { Button } from '@/components/ui/button';
import { loginHref } from '@/lib/access';

/** In the place of what only exists for who signed in, while this is a demonstration (`me.demo`). */
export function SignInNotice() {
  const pathname = usePathname();
  return (
    <EmptyState
      icon={LogIn}
      title="Entre para usar esta tela"
      action={
        <Button asChild>
          <Link href={loginHref(pathname)}>Entrar</Link>
        </Button>
      }
    >
      Você está na demonstração. Estes dados vêm da API e precisam de uma conta.
    </EmptyState>
  );
}
