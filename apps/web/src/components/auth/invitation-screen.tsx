'use client';

import { brand } from '@app/shared/web';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { AuthAlert, AuthButton, AuthFrame } from '@/components/auth/auth-frame';
import { Button } from '@/components/ui/button';
import { appHome, loginHref, withReturn } from '@/lib/access';
import { fetchMe } from '@/lib/account-api';
import { errorText, isApiRequestError } from '@/lib/api-client';
import { signOut, startFresh } from '@/lib/auth-client';
import { keepInvitationToken, takeInvitationToken } from '@/lib/invitation-token';
import { roleLabel } from '@/lib/labels';
import { acceptInvitation, previewInvitation } from '@/lib/tenants-api';

const isSignedOut = (error: unknown) =>
  isApiRequestError(error) && error.code === 'unauthenticated';

/** What the invitation offers, and who is signed in. Without a session, that is not an error. */
async function openInvitation(token: string) {
  const [preview, me] = await Promise.all([
    previewInvitation(token),
    fetchMe().catch((error: unknown) => {
      if (isSignedOut(error)) return null;
      throw error;
    }),
  ]);
  return { token, preview, email: me?.user.email ?? null };
}

const title = 'Convite';

/** `/invite#<token>`. The token lives only in the memory of this screen (`invitation-token.ts`). */
export function InvitationScreen() {
  const queryClient = useQueryClient();
  const invitation = useMutation({ mutationFn: openInvitation, gcTime: 0 });
  const { mutate: open } = invitation;
  const token = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    // Once per visit: reading it takes it out of the address.
    if (token.current !== undefined) return;
    token.current = takeInvitationToken();
    open(token.current ?? '');
  }, [open]);

  const accept = useMutation({
    mutationFn: acceptInvitation,
    gcTime: 0,
    onSuccess: () => startFresh(queryClient, appHome),
  });
  const leave = useMutation({ mutationFn: signOut });

  /** Other documents: the token has to wait in the tab for the way back. */
  const goTo = (path: string) => {
    if (token.current) keepInvitationToken(token.current);
    startFresh(queryClient, withReturn(path, '/invite'));
  };

  if (invitation.isError) {
    const { error } = invitation;
    // An answer about this token, or about the lack of one, does not change by asking again.
    const final =
      isApiRequestError(error) && ['invitation_invalid', 'validation_failed'].includes(error.code!);
    return (
      <AuthFrame title={title}>
        <AuthAlert>
          {final && !invitation.variables
            ? 'Abra de novo o link que você recebeu.'
            : errorText(error)}
        </AuthAlert>
        {final ? null : (
          <AuthButton variant="outline" onClick={() => open(token.current ?? '')}>
            Tentar de novo
          </AuthButton>
        )}
        <Button variant="link" asChild className="phone:h-11 w-full">
          <Link href={loginHref(appHome)}>Ir para o login</Link>
        </Button>
      </AuthFrame>
    );
  }

  if (!invitation.data) {
    return (
      <AuthFrame title={title}>
        <p role="status" className="text-muted-foreground text-center text-sm">
          Abrindo o convite...
        </p>
      </AuthFrame>
    );
  }

  const { preview, email } = invitation.data;
  const role = roleLabel(preview.role).toLowerCase();
  const heading = `Convite para ${preview.tenantName}`;
  const subtitle = preview.invitedBy
    ? `${preview.invitedBy} convidou você para entrar no ${brand.name} como ${role}.`
    : `Você foi convidado para entrar no ${brand.name} como ${role}.`;

  if (email && !isSignedOut(accept.error)) {
    const busy = accept.isPending || accept.isSuccess || leave.isPending || leave.isSuccess;
    const problem = accept.error ?? leave.error;
    return (
      <AuthFrame title={heading} subtitle={subtitle}>
        <p className="phone:text-left phone:text-base text-center text-sm wrap-anywhere">
          Você entrou como {email}.
        </p>
        {problem ? <AuthAlert>{errorText(problem)}</AuthAlert> : null}
        <div className="space-y-3">
          <AuthButton
            disabled={busy}
            aria-busy={accept.isPending}
            onClick={() => accept.mutate(invitation.data.token)}
          >
            {accept.isPending ? 'Aceitando...' : 'Aceitar convite'}
          </AuthButton>
          <Button
            variant="link"
            className="phone:h-11 w-full"
            disabled={busy}
            onClick={() => leave.mutate(undefined, { onSuccess: () => goTo('/login') })}
          >
            Sair e usar outra conta
          </Button>
        </div>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame title={heading} subtitle={subtitle}>
      <p className="phone:text-left phone:text-base text-center text-sm wrap-anywhere">
        Entre ou crie a conta com o e-mail convidado, <strong>{preview.email}</strong>. Depois você
        volta para aceitar.
      </p>
      <div className="space-y-3">
        <AuthButton onClick={() => goTo('/login')}>Entrar</AuthButton>
        <AuthButton variant="outline" onClick={() => goTo('/sign-up')}>
          Criar conta
        </AuthButton>
      </div>
    </AuthFrame>
  );
}
