'use client';

import { brand } from '@app/shared/web';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { AuthField, authFieldErrors, formText, PasswordField } from '@/components/auth/auth-fields';
import { AuthActions, AuthAlert, AuthButton, AuthFrame } from '@/components/auth/auth-frame';
import { EmailCodeForm } from '@/components/auth/email-code-form';
import { appHome, withReturn } from '@/lib/access';
import { errorText } from '@/lib/api-client';
import { confirmSignUp, signUp, startFresh } from '@/lib/auth-client';

const inlineLink =
  'text-primary phone:text-ink phone:relative phone:after:absolute phone:after:-inset-x-1 phone:after:-inset-y-3 font-medium hover:underline';

/** `/sign-up`: name, e-mail and password, and then the code sent to the e-mail. */
export function SignUpScreen({ returnTo }: { returnTo: string | null }) {
  const queryClient = useQueryClient();
  const submit = useMutation({ mutationFn: signUp });
  const fieldErrors = authFieldErrors(submit.error);
  const hasFieldErrors = Object.keys(fieldErrors).length > 0;

  if (submit.isSuccess) {
    return (
      <AuthFrame
        title="Confirme seu e-mail"
        subtitle={`Enviamos um código para ${submit.variables.email}.`}
      >
        <EmailCodeForm
          resendAfter={submit.data.resendAfter}
          submitLabel="Confirmar"
          back={{ label: 'Usar outro e-mail', onClick: () => submit.reset() }}
          submitCode={async (form) => {
            await confirmSignUp(formText(form, 'code'));
            startFresh(queryClient, returnTo ?? appHome);
          }}
        />
        <p className="text-muted-foreground text-center text-sm">
          Não recebeu o código? Se já existe uma conta com este e-mail,{' '}
          <Link href={withReturn('/login', returnTo)} className={inlineLink}>
            entre com ela
          </Link>{' '}
          ou use{' '}
          <Link href={withReturn('/forgot-password', returnTo)} className={inlineLink}>
            Esqueceu a senha?
          </Link>
        </p>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame title={`Criar conta no ${brand.name}`}>
      <form
        method="post"
        noValidate
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (submit.isPending) return;
          const form = new FormData(event.currentTarget);
          submit.mutate({
            name: formText(form, 'name'),
            email: formText(form, 'email').trim(),
            password: formText(form, 'password'),
          });
        }}
      >
        {submit.error && !hasFieldErrors ? <AuthAlert>{errorText(submit.error)}</AuthAlert> : null}
        <AuthField
          id="signup-name"
          label="Nome"
          name="name"
          type="text"
          autoComplete="name"
          autoCapitalize="words"
          enterKeyHint="next"
          required
          error={fieldErrors.name}
        />
        <AuthField
          id="signup-email"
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
          id="signup-password"
          autoComplete="new-password"
          required
          error={fieldErrors.password}
        />
        <AuthActions>
          <AuthButton type="submit" disabled={submit.isPending} aria-busy={submit.isPending}>
            {submit.isPending ? 'Criando conta...' : 'Criar conta'}
          </AuthButton>
        </AuthActions>
      </form>
      <p className="text-center text-sm">
        <Link
          href={withReturn('/login', returnTo)}
          className="text-ink phone:inline-grid phone:min-h-11 phone:content-center phone:px-3 font-medium hover:underline"
        >
          Já tenho uma conta
        </Link>
      </p>
    </AuthFrame>
  );
}
