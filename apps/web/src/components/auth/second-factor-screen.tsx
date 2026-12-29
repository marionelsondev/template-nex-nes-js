'use client';

import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { AuthField, authFieldErrors, formText } from '@/components/auth/auth-fields';
import { AuthActions, AuthAlert, AuthButton, AuthFrame } from '@/components/auth/auth-frame';
import { Button } from '@/components/ui/button';
import { errorText } from '@/lib/api-client';
import { confirmSecondFactor } from '@/lib/auth-client';

/** The second step of the sign-in: the code of the authenticator app, or a recovery one. */
export function SecondFactorScreen({
  onSignedIn,
  onBack,
}: {
  onSignedIn: () => void;
  onBack: () => void;
}) {
  const [recovery, setRecovery] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), [recovery]);

  const confirm = useMutation({ mutationFn: confirmSecondFactor, onSuccess: onSignedIn });
  const codeError = authFieldErrors(confirm.error).code;
  const busy = confirm.isPending || confirm.isSuccess;

  return (
    <AuthFrame
      title="Verificação em duas etapas"
      subtitle={
        recovery
          ? 'Digite um dos códigos de recuperação que você guardou. Cada um funciona uma vez.'
          : 'Digite o código de 6 números do seu aplicativo autenticador.'
      }
    >
      {confirm.error && !codeError ? <AuthAlert>{errorText(confirm.error)}</AuthAlert> : null}
      <form
        method="post"
        noValidate
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy) confirm.mutate(formText(new FormData(event.currentTarget), 'code').trim());
        }}
      >
        <AuthField
          key={String(recovery)}
          id="mfa-code"
          ref={input}
          label={recovery ? 'Código de recuperação' : 'Código'}
          name="code"
          type="text"
          inputMode={recovery ? 'text' : 'numeric'}
          autoComplete="one-time-code"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="go"
          className="tabular-nums"
          required
          error={codeError}
        />
        <AuthActions>
          <AuthButton type="submit" disabled={busy} aria-busy={busy}>
            {busy ? 'Entrando...' : 'Entrar'}
          </AuthButton>
        </AuthActions>
      </form>
      <div className="flex flex-col items-center gap-1">
        <Button
          variant="link"
          className="phone:h-11"
          disabled={busy}
          onClick={() => {
            confirm.reset();
            setRecovery(!recovery);
          }}
        >
          {recovery ? 'Usar o aplicativo autenticador' : 'Usar um código de recuperação'}
        </Button>
        <Button variant="link" className="phone:h-11" disabled={busy} onClick={onBack}>
          Voltar
        </Button>
      </div>
    </AuthFrame>
  );
}
