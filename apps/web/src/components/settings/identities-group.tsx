'use client';

import type { SecurityView } from '@app/shared/web';
import { useQuery } from '@tanstack/react-query';
import { Link2 } from 'lucide-react';
import { useState } from 'react';
import { ProviderIcon } from '@/components/auth/provider-icon';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { formatDateTime } from '@/components/fields';
import { Loaded } from '@/components/settings/loaded';
import { SettingsGroup } from '@/components/settings/settings-group';
import { SettingsRow } from '@/components/settings/settings-row';
import { useAccountAction } from '@/components/settings/use-account-action';
import { Button } from '@/components/ui/button';
import { unlinkIdentity } from '@/lib/account-api';
import { apiRequest } from '@/lib/api-client';
import { authOptionsKey, fetchAuthOptions, providerHref } from '@/lib/auth-client';
import { navigateTo } from '@/lib/browser';

type Identity = SecurityView['identities'][number];

/**
 * Linking leaves this page, and there a refusal would be a page of JSON. So the address is tried
 * first: refused, it asks to confirm who is there; accepted, the browser really goes.
 */
async function startLinking(id: string) {
  const href = providerHref(id, 'link', '/settings/security');
  await apiRequest(href, { redirect: 'manual' });
  navigateTo(href);
}

/** The accounts of providers that open this one. */
export function IdentitiesGroup({ identities }: { identities: Identity[] }) {
  const options = useQuery({ queryKey: authOptionsKey, queryFn: fetchAuthOptions });
  const [unlinking, setUnlinking] = useState<{ identity: Identity; name: string } | null>(null);
  const link = useAccountAction(startLinking);
  const unlink = useAccountAction(unlinkIdentity, 'Conta desvinculada.');

  // Without any provider in this installation there is nothing to say.
  if (options.data?.providers.length === 0 && !identities.length) return null;
  return (
    <SettingsGroup title="Contas vinculadas" icon={Link2} padded={false}>
      <Loaded query={options}>
        {({ providers }) => {
          // Also the ones of a provider that this installation no longer has.
          const gone = identities
            .filter(({ provider }) => !providers.some(({ id }) => id === provider))
            .map(({ provider }) => ({ id: provider, name: provider }));
          return (
            <ul className="divide-line divide-y">
              {[...providers, ...gone].map(({ id, name }) => {
                const identity = identities.find(({ provider }) => provider === id);
                return (
                  <li key={id}>
                    <SettingsRow
                      icon={<ProviderIcon id={id} />}
                      title={name}
                      details={
                        identity
                          ? [
                              identity.email,
                              `Vinculada em ${formatDateTime(identity.createdAt)}`,
                            ].filter(Boolean)
                          : ['Não vinculada']
                      }
                    >
                      {identity ? (
                        <Button
                          variant="outline"
                          disabled={unlink.isPending}
                          aria-label={`Desvincular ${name}`}
                          onClick={() => setUnlinking({ identity, name })}
                        >
                          Desvincular
                        </Button>
                      ) : (
                        <Button
                          variant="outline"
                          disabled={link.isPending || link.isSuccess}
                          aria-label={`Vincular ${name}`}
                          onClick={() => link.mutate(id)}
                        >
                          Vincular
                        </Button>
                      )}
                    </SettingsRow>
                  </li>
                );
              })}
            </ul>
          );
        }}
      </Loaded>
      {unlinking ? (
        <ConfirmDialog
          open
          title={`Desvincular ${unlinking.name}?`}
          description="Você deixa de entrar nesta conta por ele."
          confirmLabel="Desvincular"
          destructive
          onCancel={() => setUnlinking(null)}
          onConfirm={() => {
            unlink.mutate(unlinking.identity.id);
            setUnlinking(null);
          }}
        />
      ) : null}
    </SettingsGroup>
  );
}
