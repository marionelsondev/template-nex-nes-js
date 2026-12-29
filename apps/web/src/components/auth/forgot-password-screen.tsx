'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { AuthField, authFieldErrors, formText, PasswordField } from '@/components/auth/auth-fields';
import { AuthActions, AuthAlert, AuthButton, AuthFrame } from '@/components/auth/auth-frame';
import { EmailCodeForm } from '@/components/auth/email-code-form';
import { withReturn } from '@/lib/access';
import { errorText } from '@/lib/api-client';
import { forgotPassword, resetPassword, startFresh } from '@/lib/auth-client';

/** `/forgot-password`: the e-mail, then the code with the new password, then back to the sign-in. */
export function ForgotPasswordScreen({ returnTo }: { returnTo: string | null }) {
  const queryClient = useQueryClient();
  const request = useMutation({ mutationFn: forgotPassword });
  const emailError = authFieldErrors(request.error).email;

  const loginLink = (
    <Link
      href={withReturn('/login', returnTo)}
      className="text-ink phone:grid phone:min-h-11 phone:content-center block text-center text-sm font-medium hover:underline"
    >
      Voltar para entrar
    </Link>
  );

  if (request.isSuccess) {
    return (
      <AuthFrame
        title="Trocar senha"
        subtitle="Se existe uma conta com este e-mail, enviamos um código para ele."
      >
        <EmailCodeForm
          resendAfter={request.data.resendAfter}
          submitLabel="Trocar senha"
          back={{ label: 'Usar outro e-mail', onClick: () => request.reset() }}
          submitCode={async (form) => {
            await resetPassword({
              code: formText(form, 'code'),
              password: formText(form, 'password'),
            });
            // The API ended every session, this browser included.
            startFresh(queryClient, withReturn('/login?passwordChanged=1', returnTo));
          }}
        >
          {(errors) => (
            <>
              <PasswordField
                id="new-password"
                label="Nova senha"
                autoComplete="new-password"
                required
                error={errors.password}
              />
              <p className="text-muted-foreground phone:text-sm text-xs">
                Trocar a senha encerra todas as sessões, desvincula as contas externas, como a do
                Google, e remove o acesso dos aplicativos conectados.
              </p>
            </>
          )}
        </EmailCodeForm>
        {loginLink}
      </AuthFrame>
    );
  }

  return (
    <AuthFrame title="Esqueceu a senha?">
      <form
        method="post"
        noValidate
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (request.isPending) return;
          request.mutate({ email: formText(new FormData(event.currentTarget), 'email').trim() });
        }}
      >
        {request.error && !emailError ? <AuthAlert>{errorText(request.error)}</AuthAlert> : null}
        <AuthField
          id="recovery-email"
          label="E-mail"
          name="email"
          type="email"
          autoComplete="username"
          autoCapitalize="none"
          enterKeyHint="send"
          required
          error={emailError}
        />
        <AuthActions>
          <AuthButton type="submit" disabled={request.isPending} aria-busy={request.isPending}>
            Enviar código
          </AuthButton>
        </AuthActions>
      </form>
      {loginLink}
    </AuthFrame>
  );
}
