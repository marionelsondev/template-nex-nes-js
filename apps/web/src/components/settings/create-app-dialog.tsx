'use client';

import { OAUTH_SCOPES, type AppView, type CreatedApp, type OAuthScope } from '@app/shared/web';
import { useId, useState, type ReactNode } from 'react';
import { AuthField, formText } from '@/components/auth/auth-fields';
import { FieldLabel, RequiredMark } from '@/components/base/field-label';
import { Notice } from '@/components/base/notice';
import { CopyField, KeptCheckbox } from '@/components/settings/copy-field';
import { useConfirmedMutation } from '@/components/settings/reauthentication';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { errorText } from '@/lib/api-client';
import { createApp } from '@/lib/apps-api';
import { fieldError, fieldErrorWithin } from '@/lib/field-errors';
import { scopeLabels } from '@/lib/labels';

type Kind = AppView['kind'];

export const appKinds: Record<Kind, { label: string; hint: string }> = {
  confidential: {
    label: 'Servidor',
    hint: 'Roda em um servidor e guarda um segredo.',
  },
  public: {
    label: 'Celular ou computador',
    hint: 'Roda no aparelho da pessoa, onde um segredo não fica guardado.',
  },
};

/** The form and, in the same window, what was created: the secret comes only this time. */
export function CreateAppDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: () => void;
}) {
  const [kept, setKept] = useState(false);
  const create = useConfirmedMutation({
    mutationFn: createApp,
    gcTime: 0,
    onSuccess: onCreated,
  });
  const created = create.data;
  // Closing in the middle, or before keeping the secret, would lose it.
  const locked = create.isPending || (Boolean(created?.clientSecret) && !kept);
  return (
    <Dialog open onOpenChange={(open) => (open || locked ? undefined : onClose())}>
      <DialogContent showCloseButton={!created}>
        <DialogHeader>
          <DialogTitle>{created ? 'Aplicativo criado' : 'Criar aplicativo'}</DialogTitle>
          <DialogDescription>
            {created
              ? 'Copie os dados para configurar o aplicativo.'
              : 'Informe o que é o aplicativo e o que ele pode fazer.'}
          </DialogDescription>
        </DialogHeader>
        {created ? (
          <>
            <Created app={created} onKept={setKept} />
            <DialogFooter>
              <Button disabled={locked} onClick={onClose}>
                Fechar
              </Button>
            </DialogFooter>
          </>
        ) : (
          <AppForm busy={create.isPending} error={create.error} onSubmit={create.mutate} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function Created({ app, onKept }: { app: CreatedApp; onKept: (kept: boolean) => void }) {
  return (
    <div className="phone:px-5 space-y-4 overflow-y-auto px-6 py-3">
      <CopyField label="ID do cliente" value={app.id} />
      {app.clientSecret ? (
        <>
          <CopyField label="Segredo do cliente" value={app.clientSecret} />
          <Notice tone="warning">
            Copie o segredo agora. Depois de fechar, ele não aparece de novo.
          </Notice>
          <KeptCheckbox label="Guardei o segredo em um lugar seguro" onChange={onKept} />
        </>
      ) : null}
    </div>
  );
}

function AppForm({
  busy,
  error,
  onSubmit,
}: {
  busy: boolean;
  error: Error | null;
  onSubmit: (body: Parameters<typeof createApp>[0]) => void;
}) {
  const id = useId();
  const [kind, setKind] = useState<Kind>('confidential');
  const [scopes, setScopes] = useState<OAuthScope[]>([]);
  const nameError = fieldError(error, 'name');
  const redirectError = fieldErrorWithin(error, 'redirectUris');
  const scopesError = fieldErrorWithin(error, 'scopes');
  const inField = nameError ?? redirectError ?? scopesError;
  return (
    <form
      method="post"
      noValidate
      className="flex min-h-0 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        if (busy) return;
        const form = new FormData(event.currentTarget);
        onSubmit({
          name: formText(form, 'name'),
          kind,
          redirectUris: formText(form, 'redirectUris')
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean),
          scopes,
        });
      }}
    >
      <div className="phone:px-5 space-y-5 overflow-y-auto px-6 py-3">
        {error && !inField ? <Alert variant="destructive">{errorText(error)}</Alert> : null}
        <AuthField
          id={`${id}-name`}
          label="Nome"
          name="name"
          autoComplete="off"
          required
          error={nameError ?? undefined}
        />
        <Choices role="radiogroup" legend="Onde o aplicativo roda" id={`${id}-kind`}>
          {(Object.keys(appKinds) as Kind[]).map((value) => (
            <Choice
              key={value}
              type="radio"
              name="kind"
              checked={kind === value}
              onChange={() => setKind(value)}
              label={appKinds[value].label}
              hint={appKinds[value].hint}
            />
          ))}
        </Choices>
        <div className="space-y-1.5">
          <FieldLabel
            htmlFor={`${id}-redirect`}
            required
            className="text-ink-muted phone:text-sm text-xs"
          >
            Endereços de retorno
          </FieldLabel>
          <textarea
            id={`${id}-redirect`}
            name="redirectUris"
            rows={3}
            spellCheck={false}
            autoCapitalize="none"
            placeholder="https://app.example.com/callback"
            aria-required
            aria-invalid={redirectError ? true : undefined}
            aria-describedby={redirectError ? `${id}-redirect-error` : `${id}-redirect-help`}
            className="border-line-normal placeholder:text-ink-tertiary focus-visible:border-ink-tertiary aria-invalid:border-destructive aria-invalid:ring-destructive/20 w-full resize-y rounded-md border bg-transparent px-2.5 py-2 text-sm outline-none aria-invalid:ring-3"
          />
          {redirectError ? (
            <FieldError id={`${id}-redirect-error`}>{redirectError}</FieldError>
          ) : (
            <p id={`${id}-redirect-help`} className="text-muted-foreground text-xs">
              Um por linha. A pessoa volta para um deles depois de autorizar.
            </p>
          )}
        </div>
        <Choices role="group" legend="Permissões" id={`${id}-scopes`} error={scopesError}>
          {OAUTH_SCOPES.map((scope) => (
            <Choice
              key={scope}
              type="checkbox"
              name="scopes"
              checked={scopes.includes(scope)}
              onChange={() =>
                setScopes((current) =>
                  current.includes(scope)
                    ? current.filter((other) => other !== scope)
                    : [...current, scope],
                )
              }
              label={scopeLabels[scope]}
              hint={<code className="font-mono">{scope}</code>}
            />
          ))}
        </Choices>
      </div>
      <DialogFooter>
        <DialogClose asChild>
          <Button variant="outline" disabled={busy}>
            Cancelar
          </Button>
        </DialogClose>
        <Button type="submit" disabled={busy} aria-busy={busy}>
          Criar aplicativo
        </Button>
      </DialogFooter>
    </form>
  );
}

function FieldError({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} role="alert" className="text-small text-state-error">
      {children}
    </p>
  );
}

function Choices({
  id,
  role,
  legend,
  error,
  children,
}: {
  id: string;
  role: 'radiogroup' | 'group';
  legend: string;
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <fieldset
      role={role}
      aria-labelledby={id}
      aria-describedby={error ? `${id}-error` : undefined}
      className="space-y-1"
    >
      <legend className="mb-1 flex items-center gap-1">
        <span id={id} className="text-ink-muted phone:text-sm text-xs">
          {legend}
        </span>
        <RequiredMark />
      </legend>
      {children}
      {error ? <FieldError id={`${id}-error`}>{error}</FieldError> : null}
    </fieldset>
  );
}

function Choice({
  type,
  name,
  checked,
  onChange,
  label,
  hint,
}: {
  type: 'radio' | 'checkbox';
  name: string;
  checked: boolean;
  onChange: () => void;
  label: string;
  hint: ReactNode;
}) {
  const id = useId();
  return (
    <label className="flex items-start gap-3 py-1">
      <input
        type={type}
        name={name}
        checked={checked}
        onChange={onChange}
        aria-labelledby={id}
        aria-describedby={`${id}-help`}
        className="accent-primary mt-0.5 size-4 shrink-0"
      />
      <span className="min-w-0">
        <span id={id} className="text-body block">
          {label}
        </span>
        <span id={`${id}-help`} className="text-small text-muted-foreground block">
          {hint}
        </span>
      </span>
    </label>
  );
}
