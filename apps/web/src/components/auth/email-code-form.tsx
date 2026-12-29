'use client';

import { EMAIL_CODE_LENGTH, type AuthStep } from '@app/shared/web';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { AuthField, authFieldErrors } from '@/components/auth/auth-fields';
import { AuthActions, AuthAlert, AuthButton } from '@/components/auth/auth-frame';
import { Button } from '@/components/ui/button';
import { errorText, isApiRequestError, waitText } from '@/lib/api-client';
import { resendCode } from '@/lib/auth-client';

const onlyCodeDigits = (value: string) => value.replace(/\D/g, '').slice(0, EMAIL_CODE_LENGTH);

/** The step of the code sent by e-mail. The wait to send another one is the one the API answered. */
export function EmailCodeForm({
  resendAfter = 0,
  submitLabel,
  submitCode,
  back,
  children,
}: {
  resendAfter: AuthStep['resendAfter'];
  submitLabel: string;
  submitCode: (form: FormData) => Promise<void>;
  back: { label: string; onClick: () => void };
  /** Other fields of the form, with what the API said about them. */
  children?: (errors: ReturnType<typeof authFieldErrors>) => ReactNode;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [code, setCode] = useState('');
  const [deadline, setDeadline] = useState(() => Date.now() + resendAfter * 1000);
  const [seconds, setSeconds] = useState(resendAfter);

  useEffect(() => input.current?.focus(), []);
  useEffect(() => {
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSeconds(remaining);
      if (remaining === 0) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [deadline]);

  function waitFor(wait: number) {
    setSeconds(wait);
    setDeadline(Date.now() + wait * 1000);
  }

  const submit = useMutation({ mutationFn: submitCode });
  const resend = useMutation({
    mutationFn: resendCode,
    onSuccess: (step) => {
      submit.reset();
      setCode('');
      waitFor(step.resendAfter ?? 0);
      input.current?.focus();
    },
    onError: (error) => {
      if (isApiRequestError(error) && error.retryAfter) waitFor(error.retryAfter);
    },
  });
  const fieldErrors = authFieldErrors(submit.error);
  const inField = Boolean(fieldErrors.code ?? fieldErrors.password);
  // The step ended: neither this code nor a new one works anymore, only starting again.
  const expired = [submit.error, resend.error].some(
    (error) => isApiRequestError(error) && error.code === 'flow_expired',
  );
  const busy = submit.isPending || submit.isSuccess || resend.isPending;
  const canSubmit = !busy && !expired && code.length === EMAIL_CODE_LENGTH;

  return (
    <div className="space-y-3">
      {submit.error && !inField ? <AuthAlert>{errorText(submit.error)}</AuthAlert> : null}
      <form
        method="post"
        noValidate
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!canSubmit) return;
          resend.reset();
          submit.mutate(new FormData(event.currentTarget));
        }}
      >
        <AuthField
          id={`${id}-code`}
          ref={input}
          label="Código"
          name="code"
          required
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          enterKeyHint={children ? 'next' : 'go'}
          className="phone:!text-2xl phone:text-center phone:tracking-[0.35em] tabular-nums"
          maxLength={EMAIL_CODE_LENGTH}
          value={code}
          error={fieldErrors.code}
          onChange={(event) => setCode(onlyCodeDigits(event.currentTarget.value))}
          onPaste={(event) => {
            const pasted = onlyCodeDigits(event.clipboardData.getData('text'));
            if (pasted.length !== EMAIL_CODE_LENGTH) return;
            event.preventDefault();
            setCode(pasted);
          }}
        />
        {children?.(fieldErrors)}
        <AuthActions>
          <AuthButton
            type="submit"
            className="h-11 text-sm"
            aria-busy={submit.isPending}
            disabled={!canSubmit}
          >
            {submitLabel}
          </AuthButton>
        </AuthActions>
      </form>
      <div className="flex flex-col items-center gap-1">
        <Button
          variant="link"
          className="phone:h-11"
          disabled={busy || expired || seconds > 0}
          aria-busy={resend.isPending}
          aria-describedby={seconds > 0 ? `${id}-wait` : undefined}
          onClick={() => resend.mutate()}
        >
          Reenviar código
        </Button>
        {seconds > 0 && !expired ? (
          <p id={`${id}-wait`} className="text-muted-foreground phone:text-sm text-xs">
            Disponível em {waitText(seconds)}
          </p>
        ) : null}
        {resend.isSuccess ? (
          <p role="status" className="text-muted-foreground text-sm">
            Enviamos um novo código.
          </p>
        ) : null}
        {resend.error ? <AuthAlert>{errorText(resend.error)}</AuthAlert> : null}
        <Button variant="link" className="phone:h-11" onClick={back.onClick} disabled={busy}>
          {back.label}
        </Button>
      </div>
    </div>
  );
}
