'use client';

import { brand, type AuthOptions } from '@app/shared/web';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { AuthField, authFieldErrors, formText, PasswordField } from '@/components/auth/auth-fields';
import { AuthActions, AuthAlert, AuthButton, AuthFrame } from '@/components/auth/auth-frame';
import { ProviderIcon } from '@/components/auth/provider-icon';
import { SecondFactorScreen } from '@/components/auth/second-factor-screen';
import { appHome, withReturn } from '@/lib/access';
import { errorText } from '@/lib/api-client';
import { providerHref, signIn, startFresh } from '@/lib/auth-client';
import { providerErrorText } from '@/lib/labels';

/** `/login`. The server gives the providers, so the form is drawn before the page is ready. */
export function LoginScreen({
  providers,
  returnTo,
  error,
  passwordChanged = false,
  secondFactor = false,
}: AuthOptions & {
  returnTo: string | null;
  /** Code that the API put in the address on the way back from a provider. */
  error?: string | undefined;
  passwordChanged?: boolean;
  /** Opened in the second step, by who came from a provider. */
  secondFactor?: boolean;
}) {
  const queryClient = useQueryClient();
  const [step, setStep] = useState<'password' | 'mfa'>(secondFactor ? 'mfa' : 'password');
  const enter = () => startFresh(queryClient, returnTo ?? appHome);

  const submit = useMutation({
    mutationFn: signIn,
    onSuccess: ({ next }) => (next === 'mfa' ? setStep('mfa') : enter()),
  });
  const busy = submit.isPending || (submit.isSuccess && submit.data.next === 'signed_in');
  const fieldErrors = authFieldErrors(submit.error);
  const hasFieldErrors = Object.keys(fieldErrors).length > 0;

  if (step === 'mfa')
    return <SecondFactorScreen onSignedIn={enter} onBack={() => setStep('password')} />;

  return (
    <AuthFrame title={`Entrar no ${brand.name}`}>
      {error && submit.isIdle ? <AuthAlert>{providerErrorText(error)}</AuthAlert> : null}
      {passwordChanged ? (
        <p
          role="status"
          className="bg-muted phone:rounded-xl phone:border-0 phone:px-4 phone:text-base rounded-lg border p-3 text-sm"
        >
          Sua senha foi alterada. Entre com a nova senha.
        </p>
      ) : null}

      {providers.length ? (
        <>
          <div className="space-y-3">
            {providers.map(({ id, name }) => (
              <AuthButton key={id} variant="outline" className="gap-2.5" asChild>
                <a href={providerHref(id, 'sign_in', returnTo ?? appHome)}>
                  <ProviderIcon id={id} />
                  Continuar com {name}
                </a>
              </AuthButton>
            ))}
          </div>
          <div
            aria-hidden="true"
            className="text-muted-foreground phone:h-5 flex h-10 items-center gap-4 text-sm"
          >
            <span className="bg-line-strong h-px flex-1" />
            ou
            <span className="bg-line-strong h-px flex-1" />
          </div>
        </>
      ) : null}

      {/* POST: sent before the page finishes loading, the password must not go to the address. */}
      <form
        method="post"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (busy) return;
          const form = new FormData(event.currentTarget);
          submit.mutate({
            email: formText(form, 'email').trim(),
            password: formText(form, 'password'),
          });
        }}
        className="phone:space-y-4 phone:pt-0 space-y-6 pt-2"
      >
        {submit.error && !hasFieldErrors ? <AuthAlert>{errorText(submit.error)}</AuthAlert> : null}

        <AuthField
          id="login-email"
          label="E-mail"
          name="email"
          type="email"
          autoComplete="username"
          autoCapitalize="none"
          enterKeyHint="next"
          required
          error={fieldErrors.email}
        />
        <PasswordField
          id="login-password"
          autoComplete="current-password"
          required
          error={fieldErrors.password}
        />
        <Link
          href={withReturn('/forgot-password', returnTo)}
          className="text-muted-foreground hover:text-ink phone:-mt-2 phone:grid phone:min-h-11 phone:content-center phone:justify-self-start phone:text-left phone:text-sm -mt-3 block text-center text-xs hover:underline"
        >
          Esqueceu a senha?
        </Link>

        <AuthActions className="phone:!mt-1">
          <AuthButton type="submit" disabled={busy} aria-busy={busy}>
            {busy ? 'Entrando...' : 'Entrar'}
          </AuthButton>
        </AuthActions>
      </form>

      <p className="text-muted-foreground phone:text-sm text-center text-xs">
        Não tem uma conta?{' '}
        <Link
          href={withReturn('/sign-up', returnTo)}
          className="text-ink phone:relative phone:after:absolute phone:after:-inset-x-3 phone:after:-inset-y-3.5 underline underline-offset-2"
        >
          Criar conta
        </Link>
      </p>
    </AuthFrame>
  );
}
