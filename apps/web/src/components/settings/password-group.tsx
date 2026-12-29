'use client';

import { useQueryClient } from '@tanstack/react-query';
import { KeyRound } from 'lucide-react';
import { useState } from 'react';
import { useMe } from '@/components/access-context';
import { formText, PasswordField } from '@/components/auth/auth-fields';
import { useToast } from '@/components/layout/toast-provider';
import { useConfirmedMutation } from '@/components/settings/reauthentication';
import { SettingsGroup } from '@/components/settings/settings-group';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { accountKey, changePassword } from '@/lib/account-api';
import { errorText } from '@/lib/api-client';
import { fieldError } from '@/lib/field-errors';

/** The current password is not asked here: the API asks to confirm who is there. */
export function PasswordGroup({ hasPassword }: { hasPassword: boolean }) {
  const { user } = useMe();
  const queryClient = useQueryClient();
  const toast = useToast();
  /** Saved, the form starts again, empty. */
  const [turn, setTurn] = useState(0);
  const save = useConfirmedMutation({
    mutationFn: changePassword,
    gcTime: 0,
    onSuccess: () => {
      setTurn((current) => current + 1);
      toast({ message: 'Senha salva.' });
      void queryClient.invalidateQueries({ queryKey: accountKey });
    },
  });
  const passwordError = fieldError(save.error, 'password') ?? undefined;
  return (
    <SettingsGroup title="Senha" icon={KeyRound}>
      <form
        key={turn}
        method="post"
        noValidate
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (save.isPending) return;
          save.mutate({ password: formText(new FormData(event.currentTarget), 'password') });
        }}
      >
        {save.error && !passwordError ? (
          <Alert variant="destructive">{errorText(save.error)}</Alert>
        ) : null}
        {/* Tells the password manager whose password this is. */}
        <input type="email" autoComplete="username" value={user.email} readOnly hidden />
        <PasswordField
          id="account-password"
          label={hasPassword ? 'Nova senha' : 'Senha'}
          autoComplete="new-password"
          required
          error={passwordError}
        />
        <p className="text-muted-foreground text-sm">
          Ao salvar, as outras sessões são encerradas e os aplicativos conectados perdem o acesso.
        </p>
        <Button type="submit" disabled={save.isPending} aria-busy={save.isPending}>
          {hasPassword ? 'Trocar senha' : 'Criar senha'}
        </Button>
      </form>
    </SettingsGroup>
  );
}
