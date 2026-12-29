'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LogIn, LogOut, Plus } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useMe } from '@/components/access-context';
import { NameAvatar } from '@/components/base/name-avatar';
import { ThemePicker } from '@/components/layout/theme-picker';
import { useToast } from '@/components/layout/toast-provider';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { appHome, loginHref } from '@/lib/access';
import { signOut as endSession, startFresh } from '@/lib/auth-client';
import { roleLabel } from '@/lib/labels';
import { activateTenant } from '@/lib/tenants-api';

/** Who is using the app, the organization in use, the appearance and the way out. */
export function AccountMenu() {
  const me = useMe();
  const pathname = usePathname();
  const toast = useToast();
  const queryClient = useQueryClient();
  const onError = (error: Error) => toast({ message: error.message, problem: true });
  const signOut = useMutation({
    mutationFn: endSession,
    onSuccess: () => startFresh(queryClient, '/login'),
    onError,
  });
  const activate = useMutation({
    mutationFn: activateTenant,
    onSuccess: () => startFresh(queryClient, appHome),
    onError,
  });

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Menu da conta"
          title={me.user.name}
          className="hover:ring-support focus-visible:ring-support data-[state=open]:ring-support flex size-7.5 items-center justify-center rounded-lg outline-none hover:ring-2 focus-visible:ring-2 data-[state=open]:ring-2"
        >
          <NameAvatar name={me.user.name} seed={me.user.id} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-64">
        <DropdownMenuLabel className="space-y-0.5">
          <p className="text-foreground truncate text-sm font-medium">{me.user.name}</p>
          {me.tenant ? (
            <p className="text-muted-foreground text-xs font-normal">{roleLabel(me.tenant.role)}</p>
          ) : null}
          <p className="text-muted-foreground truncate text-xs font-normal">{me.user.email}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-muted-foreground text-xs font-normal">
          Organização
        </DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={me.tenant?.id ?? ''}
          onValueChange={(id) => {
            if (id !== me.tenant?.id) activate.mutate(id);
          }}
        >
          {me.tenants.map(({ id, name }) => (
            <DropdownMenuRadioItem key={id} value={id}>
              <span className="truncate">{name}</span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuItem asChild>
          <Link href="/organization/new">
            <Plus aria-hidden="true" />
            Nova organização
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <div className="px-1 pb-1" onKeyDown={(event) => event.stopPropagation()}>
          <ThemePicker collapsed={false} />
        </div>
        {me.demo ? (
          <DropdownMenuItem asChild>
            <Link href={loginHref(pathname)}>
              <LogIn aria-hidden="true" />
              Entrar
            </Link>
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem disabled={signOut.isPending} onSelect={() => signOut.mutate()}>
            <LogOut aria-hidden="true" />
            Sair
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
