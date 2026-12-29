'use client';

import { useQuery } from '@tanstack/react-query';
import type { ConsentView } from '@app/shared/web';
import { Check } from 'lucide-react';
import Link from 'next/link';
import { useEffect, type ReactNode } from 'react';
import { AuthActions, AuthAlert, AuthButton, AuthFrame } from '@/components/auth/auth-frame';
import { ToastProvider } from '@/components/layout/toast-provider';
import {
  ReauthenticationProvider,
  useConfirmedMutation,
} from '@/components/settings/reauthentication';
import { loginHref } from '@/lib/access';
import { errorText, isApiRequestError } from '@/lib/api-client';
import { decideConsent, fetchConsent } from '@/lib/auth-client';
import { navigateTo } from '@/lib/browser';

const blockedSchemes = ['javascript:', 'data:', 'vbscript:', 'blob:', 'file:', 'about:'];

/**
 * Whether the browser may follow the address the application answers from: a site, the person's own
 * computer or an application scheme, never one that runs or embeds content in this page.
 */
export function isSafeApplicationUrl(value: string): boolean {
  try {
    return !blockedSchemes.includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

const unknownTitle = 'Autorizar aplicativo';
const codeOf = (error: unknown) => (isApiRequestError(error) ? error.code : undefined);

function StatusText({ children }: { children: ReactNode }) {
  return (
    <p
      role="status"
      className="text-muted-foreground phone:text-left phone:text-base text-center text-sm wrap-anywhere"
    >
      {children}
    </p>
  );
}

/** The session ended: the sign-in comes back to this same request. */
function OpenLogin({ request }: { request: string }) {
  useEffect(
    () => navigateTo(loginHref(`/oauth/consent?${new URLSearchParams({ request })}`)),
    [request],
  );
  return <StatusText>Abrindo o login...</StatusText>;
}

/** A refusal that asking again would not change. */
function Refusal({ error, request }: { error: Error; request: string }) {
  if (codeOf(error) === 'unauthenticated') return <OpenLogin request={request} />;
  if (codeOf(error) === 'mfa_required') {
    return (
      <>
        <AuthAlert>{errorText(error)}</AuthAlert>
        <AuthButton variant="outline" asChild>
          <Link href="/settings/security">Ativar em Configurações</Link>
        </AuthButton>
      </>
    );
  }
  return (
    <AuthAlert>
      {codeOf(error) === 'not_found'
        ? 'Este pedido não vale mais. Volte ao aplicativo e comece de novo.'
        : errorText(error)}
    </AuthAlert>
  );
}

const canRetry = (error: Error) =>
  !isApiRequestError(error) ||
  error.status >= 500 ||
  error.status === 429 ||
  // The person gave up on confirming, and may still decide.
  error.code === 'reauthentication_required';

/** `/oauth/consent`: an application asks for access. The page only shows what the API answers. */
export function ConsentScreen({ request }: { request: string }) {
  const consent = useQuery({
    queryKey: ['consent', request],
    queryFn: () => fetchConsent(request),
    // The request belongs to this visit: never shown from an earlier one, never read again alone.
    gcTime: 0,
    staleTime: Infinity,
  });
  if (!consent.data) {
    return (
      <AuthFrame title={unknownTitle}>
        {consent.isFetching ? (
          <StatusText>Carregando o pedido...</StatusText>
        ) : consent.error ? (
          <>
            <Refusal error={consent.error} request={request} />
            {canRetry(consent.error) ? (
              <AuthButton variant="outline" onClick={() => void consent.refetch()}>
                Tentar de novo
              </AuthButton>
            ) : null}
          </>
        ) : null}
      </AuthFrame>
    );
  }

  return (
    <ToastProvider>
      <ReauthenticationProvider email={consent.data.user.email}>
        <Decision request={request} view={consent.data} />
      </ReauthenticationProvider>
    </ToastProvider>
  );
}

function Decision({ request, view }: { request: string; view: ConsentView }) {
  const { app, tenantName, user, scopes } = view;
  // Allowing asks for a recent sign-in: the access given lasts longer than the session.
  const decide = useConfirmedMutation({
    mutationFn: async (decision: 'allow' | 'deny') => {
      const { redirectTo } = await decideConsent(request, { decision });
      const safe = isSafeApplicationUrl(redirectTo);
      if (safe) navigateTo(redirectTo);
      return { safe };
    },
  });
  const title = `Autorizar ${app.name}?`;
  if (decide.isSuccess || (decide.error && !canRetry(decide.error))) {
    return (
      <AuthFrame title={title}>
        {decide.error ? (
          <Refusal error={decide.error} request={request} />
        ) : decide.data?.safe ? (
          <StatusText>Voltando para {app.name}...</StatusText>
        ) : (
          <AuthAlert>O endereço de volta do aplicativo não é seguro. Nada foi enviado.</AuthAlert>
        )}
      </AuthFrame>
    );
  }

  const busy = decide.isPending;
  return (
    <AuthFrame title={title}>
      <dl className="phone:text-base phone:[&_dt]:text-sm space-y-3 text-sm wrap-anywhere">
        <div>
          <dt className="text-muted-foreground">Conta</dt>
          <dd>
            {user.name}, {tenantName}
            <span className="text-muted-foreground block">{user.email}</span>
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Você volta para</dt>
          <dd>{app.redirectHost}</dd>
        </div>
      </dl>
      <div className="space-y-3">
        <h2 className="phone:text-base text-sm font-medium">O aplicativo poderá:</h2>
        <ul className="phone:text-base space-y-2 text-sm">
          {scopes.map(({ scope, label }) => (
            <li key={scope} className="flex items-start gap-2.5">
              <Check aria-hidden="true" className="text-ink-tertiary mt-0.5 size-4 shrink-0" />
              {label}
            </li>
          ))}
        </ul>
      </div>
      <p className="text-muted-foreground phone:text-sm text-xs">
        Permita só se você confia neste aplicativo. Dá para remover o acesso em Configurações,
        Segurança.
      </p>
      {decide.error ? <AuthAlert>{errorText(decide.error)}</AuthAlert> : null}
      <AuthActions className="grid grid-cols-2 gap-2">
        <AuthButton variant="outline" disabled={busy} onClick={() => decide.mutate('deny')}>
          Cancelar
        </AuthButton>
        <AuthButton disabled={busy} aria-busy={busy} onClick={() => decide.mutate('allow')}>
          {busy ? 'Enviando...' : 'Permitir'}
        </AuthButton>
      </AuthActions>
    </AuthFrame>
  );
}
