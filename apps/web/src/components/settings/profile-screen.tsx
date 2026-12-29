'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { UserRound } from 'lucide-react';
import { useMe } from '@/components/access-context';
import { useToast } from '@/components/layout/toast-provider';
import { NameForm } from '@/components/settings/name-form';
import { SettingsGroup } from '@/components/settings/settings-group';
import { SettingsPage } from '@/components/settings/settings-page';
import { SettingsRow } from '@/components/settings/settings-row';
import { meQueryKey } from '@/lib/access';
import { updateProfile } from '@/lib/account-api';

/** Settings, Perfil: who the person is, in every organization. */
export function ProfileScreen() {
  return (
    <SettingsPage title="Perfil">
      <ProfileGroup />
    </SettingsPage>
  );
}

function ProfileGroup() {
  const { user } = useMe();
  const queryClient = useQueryClient();
  const toast = useToast();
  const save = useMutation({
    mutationFn: updateProfile,
    onSuccess: (me) => {
      queryClient.setQueryData(meQueryKey, me);
      toast({ message: 'Alterações salvas.' });
    },
  });
  return (
    <SettingsGroup title="Seus dados" icon={UserRound} padded={false}>
      <div className="divide-line divide-y">
        <div className="p-5">
          <NameForm
            key={user.name}
            id="profile-name"
            label="Nome"
            autoComplete="name"
            name={user.name}
            busy={save.isPending}
            error={save.error}
            onSave={(name) => save.mutate({ name })}
          />
        </div>
        <SettingsRow title="E-mail" details={[user.email]} />
      </div>
    </SettingsGroup>
  );
}
