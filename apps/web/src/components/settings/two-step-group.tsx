'use client';

import { brand, type SecurityView, type TotpEnrollment } from '@app/shared/web';
import { useQueryClient } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import { useRef, useState } from 'react';
import { AuthField, formText } from '@/components/auth/auth-fields';
import { Notice } from '@/components/base/notice';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { CopyButton, CopyField, KeptCheckbox } from '@/components/settings/copy-field';
import { useConfirmedMutation } from '@/components/settings/reauthentication';
import { SettingsGroup } from '@/components/settings/settings-group';
import { SettingsRow } from '@/components/settings/settings-row';
import { useAccountAction } from '@/components/settings/use-account-action';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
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
import {
  accountKey,
  confirmTotp,
  disableTotp,
  enrollTotp,
  newRecoveryCodes,
} from '@/lib/account-api';
import { errorText } from '@/lib/api-client';
import { fieldError } from '@/lib/field-errors';

/** The second step of the sign-in: the authenticator app and the recovery codes. */
export function TwoStepGroup({ mfa }: { mfa: SecurityView['mfa'] }) {
  const [asked, setAsked] = useState<'disable' | 'codes' | null>(null);
  /** Shown once: they are nowhere else in the browser. */
  const [codes, setCodes] = useState<string[] | null>(null);
  const enroll = useAccountAction(enrollTotp);
  const disable = useAccountAction(disableTotp, 'Verificação em duas etapas desativada.');
  const replace = useAccountAction(newRecoveryCodes);

  return (
    <SettingsGroup title="Verificação em duas etapas" icon={ShieldCheck} padded={false}>
      <div className="divide-line divide-y">
        <SettingsRow
          title={
            <>
              Aplicativo autenticador
              {mfa.enabled ? <Badge variant="outline">Ativo</Badge> : null}
            </>
          }
          details={['Além da senha, pede um código que só o seu celular mostra.']}
        >
          {mfa.enabled ? (
            <Button variant="outline" onClick={() => setAsked('disable')}>
              Desativar
            </Button>
          ) : (
            <Button
              disabled={enroll.isPending}
              aria-busy={enroll.isPending}
              onClick={() => enroll.mutate()}
            >
              Ativar
            </Button>
          )}
        </SettingsRow>
        {mfa.enabled ? (
          <SettingsRow
            title="Códigos de recuperação"
            details={[`Restam ${mfa.recoveryCodesLeft}. Servem para entrar sem o celular.`]}
          >
            <Button
              variant="outline"
              disabled={replace.isPending}
              onClick={() => setAsked('codes')}
            >
              Gerar novos
            </Button>
          </SettingsRow>
        ) : null}
      </div>

      {codes ? (
        <RecoveryCodesDialog codes={codes} onClose={() => setCodes(null)} />
      ) : enroll.data ? (
        <EnrollDialog
          enrollment={enroll.data}
          onClose={() => enroll.reset()}
          onEnabled={(next) => {
            setCodes(next);
            enroll.reset();
          }}
        />
      ) : null}
      {asked ? (
        <ConfirmDialog
          open
          {...(asked === 'disable'
            ? {
                title: 'Desativar a verificação em duas etapas?',
                description:
                  'A conta fica protegida só pela senha. As outras sessões são encerradas, e os códigos de recuperação deixam de funcionar.',
                confirmLabel: 'Desativar',
                destructive: true,
              }
            : {
                title: 'Gerar novos códigos de recuperação?',
                description: 'Os códigos de antes deixam de funcionar.',
                confirmLabel: 'Gerar novos',
              })}
          onCancel={() => setAsked(null)}
          onConfirm={() => {
            setAsked(null);
            if (asked === 'disable') disable.mutate();
            else
              replace.mutate(undefined, {
                onSuccess: ({ recoveryCodes }) => {
                  setCodes(recoveryCodes);
                  replace.reset();
                },
              });
          }}
        />
      ) : null}
    </SettingsGroup>
  );
}

/** The secret, by the QR code or typed, and the first code that proves the app has it. */
function EnrollDialog({
  enrollment,
  onClose,
  onEnabled,
}: {
  enrollment: TotpEnrollment;
  onClose: () => void;
  onEnabled: (codes: string[]) => void;
}) {
  const queryClient = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const confirm = useConfirmedMutation({
    mutationFn: confirmTotp,
    gcTime: 0,
    onSuccess: ({ recoveryCodes }) => {
      void queryClient.invalidateQueries({ queryKey: accountKey });
      onEnabled(recoveryCodes);
    },
  });
  const codeError = fieldError(confirm.error, 'code') ?? undefined;
  const busy = confirm.isPending;
  return (
    <Dialog open onOpenChange={(open) => (open || busy ? undefined : onClose())}>
      <DialogContent
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          input.current?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>Ativar verificação em duas etapas</DialogTitle>
          <DialogDescription>
            Leia o código com o aplicativo autenticador e digite o número que ele mostrar.
          </DialogDescription>
        </DialogHeader>
        <form
          method="post"
          noValidate
          className="flex min-h-0 flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            if (!busy) confirm.mutate(formText(new FormData(event.currentTarget), 'code').trim());
          }}
        >
          <div className="phone:px-5 space-y-4 overflow-y-auto px-6 py-3">
            {confirm.error && !codeError ? (
              <Alert variant="destructive">{errorText(confirm.error)}</Alert>
            ) : null}
            <p className="text-sm">
              1. No aplicativo autenticador do celular, leia este código ou digite a chave.
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={enrollment.qr}
              alt="Código QR para o aplicativo autenticador"
              className="border-line mx-auto size-44 rounded-lg border"
            />
            <CopyField label="Chave" value={enrollment.secret} />
            <p className="text-sm">2. Digite o código de 6 números que ele mostrar.</p>
            <AuthField
              ref={input}
              id="totp-code"
              label="Código"
              name="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              className="tabular-nums"
              required
              error={codeError}
            />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" disabled={busy}>
                Cancelar
              </Button>
            </DialogClose>
            <Button type="submit" disabled={busy} aria-busy={busy}>
              Ativar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function download(codes: string[]) {
  const url = URL.createObjectURL(
    new Blob([`${brand.name}: códigos de recuperação\n\n${codes.join('\n')}\n`], {
      type: 'text/plain',
    }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = 'codigos-de-recuperacao.txt';
  link.click();
  URL.revokeObjectURL(url);
}

/** They do not come again, so only who says they were kept closes the window. */
function RecoveryCodesDialog({ codes, onClose }: { codes: string[]; onClose: () => void }) {
  const [kept, setKept] = useState(false);
  return (
    <Dialog open onOpenChange={(open) => (open || !kept ? undefined : onClose())}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Guarde os códigos de recuperação</DialogTitle>
          <DialogDescription>Cada um serve uma vez para entrar sem o celular.</DialogDescription>
        </DialogHeader>
        <div className="phone:px-5 space-y-4 overflow-y-auto px-6 py-3">
          <Notice tone="warning">
            Eles não aparecem de novo. Cada um serve uma vez para entrar sem o celular.
          </Notice>
          <ul
            aria-label="Códigos de recuperação"
            className="bg-surface-subtle grid grid-cols-2 gap-x-4 gap-y-2 rounded-lg p-4 text-center font-mono text-sm"
          >
            {codes.map((code) => (
              <li key={code}>{code}</li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-2">
            <CopyButton text={codes.join('\n')} label="Copiar códigos" />
            <Button variant="outline" size="lg" onClick={() => download(codes)}>
              Baixar
            </Button>
          </div>
          <KeptCheckbox label="Guardei os códigos em um lugar seguro" onChange={setKept} />
        </div>
        <DialogFooter>
          <Button disabled={!kept} onClick={onClose}>
            Fechar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
