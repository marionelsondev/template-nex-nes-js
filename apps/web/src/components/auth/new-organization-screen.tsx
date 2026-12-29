'use client';

import type { MeResponse } from '@app/shared/web';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { AuthField, authFieldErrors, formText } from '@/components/auth/auth-fields';
import { AuthActions, AuthAlert, AuthButton, AuthFrame } from '@/components/auth/auth-frame';
import { Button } from '@/components/ui/button';
import { appHome } from '@/lib/access';
import { errorText } from '@/lib/api-client';
import { signOut, startFresh } from '@/lib/auth-client';
import { activateTenant, createTenant } from '@/lib/tenants-api';

/** `/organization/new`: from the account menu, or the first screen of who is in no organization. */
export function NewOrganizationScreen({ me: { user, tenant, tenants } }: { me: MeResponse }) {
  const queryClient = useQueryClient();
  const enter = () => startFresh(queryClient, appHome);
  const create = useMutation({ mutationFn: createTenant, onSuccess: enter });
  const activate = useMutation({ mutationFn: activateTenant, onSuccess: enter });
  const leave = useMutation({
    mutationFn: signOut,
    onSuccess: () => startFresh(queryClient, '/login'),
  });
  const actions = [create, activate, leave];
  const busy = actions.some(({ isPending, isSuccess }) => isPending || isSuccess);
  const nameError = authFieldErrors(create.error).name;
  const problem = nameError ? null : actions.find(({ error }) => error)?.error;

  return (
    <AuthFrame
      title="Nova organização"
      subtitle={
        tenant ? undefined : 'Crie uma para começar, ou abra o link do convite que você recebeu.'
      }
    >
      {problem ? <AuthAlert>{errorText(problem)}</AuthAlert> : null}
      <form
        method="post"
        noValidate
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy) create.mutate({ name: formText(new FormData(event.currentTarget), 'name') });
        }}
      >
        <AuthField
          id="organization-name"
          label="Nome da organização"
          name="name"
          type="text"
          autoComplete="organization"
          enterKeyHint="go"
          required
          error={nameError}
        />
        <AuthActions>
          <AuthButton type="submit" disabled={busy} aria-busy={create.isPending}>
            {create.isPending ? 'Criando...' : 'Criar organização'}
          </AuthButton>
        </AuthActions>
      </form>
      {/* Taken out of the one in use, the person may still be in others. */}
      {!tenant && tenants.length ? (
        <div className="space-y-3">
          <p className="text-muted-foreground text-center text-sm">Ou entre em uma das suas:</p>
          {tenants.map(({ id, name }) => (
            <AuthButton
              key={id}
              variant="outline"
              disabled={busy}
              onClick={() => activate.mutate(id)}
            >
              <span className="truncate">{name}</span>
            </AuthButton>
          ))}
        </div>
      ) : null}
      {tenant ? (
        <Button variant="link" asChild className="phone:h-11 w-full">
          <Link href={appHome}>Voltar ao app</Link>
        </Button>
      ) : (
        <div className="text-center">
          <p className="text-muted-foreground text-xs wrap-anywhere">
            Você entrou como {user.email}
          </p>
          <Button
            variant="link"
            className="phone:h-11"
            disabled={busy}
            onClick={() => leave.mutate()}
          >
            Sair
          </Button>
        </div>
      )}
    </AuthFrame>
  );
}
