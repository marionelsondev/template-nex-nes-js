'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Building2, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useMe } from '@/components/access-context';
import { useToast } from '@/components/layout/toast-provider';
import { CatalogSwitch } from '@/components/settings/catalog-ui';
import { NameForm } from '@/components/settings/name-form';
import { useConfirmedMutation } from '@/components/settings/reauthentication';
import { SettingsGroup } from '@/components/settings/settings-group';
import { SettingsPage } from '@/components/settings/settings-page';
import { SettingsRow } from '@/components/settings/settings-row';
import { Alert } from '@/components/ui/alert';
import { meQueryKey } from '@/lib/access';
import { errorText, isApiRequestError } from '@/lib/api-client';
import { updateTenant } from '@/lib/tenants-api';

/** Settings, Geral: the organization in use. */
export function OrganizationScreen() {
  return (
    <SettingsPage title="Geral" requires="canManageTenant">
      <OrganizationGroups />
    </SettingsPage>
  );
}

function OrganizationGroups() {
  const { tenant } = useMe();
  const queryClient = useQueryClient();
  const toast = useToast();
  const options = {
    mutationFn: updateTenant,
    onSuccess: (me: Awaited<ReturnType<typeof updateTenant>>) => {
      queryClient.setQueryData(meQueryKey, me);
      toast({ message: 'Alterações salvas.' });
    },
  };
  const rename = useConfirmedMutation(options);
  const requireMfa = useConfirmedMutation(options);
  if (!tenant) return null;

  return (
    <>
      <SettingsGroup title="Organização" icon={Building2}>
        <NameForm
          key={tenant.name}
          id="organization-name"
          label="Nome da organização"
          autoComplete="organization"
          name={tenant.name}
          busy={rename.isPending}
          error={rename.error}
          onSave={(name) => rename.mutate({ name })}
        />
      </SettingsGroup>
      <SettingsGroup title="Segurança" icon={ShieldCheck} padded={false}>
        <SettingsRow
          title="Exigir verificação em duas etapas"
          details={['Quem não tiver ativado na própria conta fica sem acesso a esta organização.']}
        >
          <CatalogSwitch
            label="Exigir verificação em duas etapas"
            value={tenant.requireMfa}
            disabled={requireMfa.isPending}
            onChange={(next) => requireMfa.mutate({ requireMfa: next })}
          />
        </SettingsRow>
        {requireMfa.error ? (
          <div className="px-5 pb-4">
            <Alert variant="destructive">
              {errorText(requireMfa.error)}
              {isApiRequestError(requireMfa.error) && requireMfa.error.code === 'mfa_required' ? (
                <Link href="/settings/security" className="underline underline-offset-2">
                  Abrir Segurança
                </Link>
              ) : null}
            </Alert>
          </div>
        ) : null}
      </SettingsGroup>
    </>
  );
}
