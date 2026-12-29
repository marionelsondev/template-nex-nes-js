'use client';

import type { ConnectedApp } from '@app/shared/web';
import { useQuery } from '@tanstack/react-query';
import { Plug } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { formatDateTime } from '@/components/fields';
import { Loaded } from '@/components/settings/loaded';
import { SettingsGroup } from '@/components/settings/settings-group';
import { SettingsRow } from '@/components/settings/settings-row';
import { useAccountAction } from '@/components/settings/use-account-action';
import { Button } from '@/components/ui/button';
import { connectedAppsQuery, disconnectApp } from '@/lib/account-api';
import { scopeLabels } from '@/lib/labels';

/** The applications this person let in. */
export function ConnectedAppsGroup() {
  const apps = useQuery(connectedAppsQuery);
  const [removing, setRemoving] = useState<ConnectedApp | null>(null);
  const disconnect = useAccountAction(disconnectApp, 'Acesso removido.');
  return (
    <SettingsGroup title="Aplicativos conectados" icon={Plug} padded={false}>
      <Loaded query={apps}>
        {(list) =>
          list.length ? (
            <ul className="divide-line divide-y">
              {list.map((app) => (
                <li key={app.id}>
                  <SettingsRow
                    title={app.name}
                    details={[
                      `${app.tenantName} · ${app.lastUsedAt ? `último uso em ${formatDateTime(app.lastUsedAt)}` : 'nunca usado'}`,
                      app.scopes.map((scope) => scopeLabels[scope]).join('; '),
                    ]}
                  >
                    <Button
                      variant="outline"
                      disabled={disconnect.isPending}
                      aria-label={`Remover o acesso de ${app.name}`}
                      onClick={() => setRemoving(app)}
                    >
                      Remover acesso
                    </Button>
                  </SettingsRow>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground p-5 text-sm">
              Nenhum aplicativo tem acesso à sua conta.
            </p>
          )
        }
      </Loaded>
      {removing ? (
        <ConfirmDialog
          open
          title={`Remover o acesso de ${removing.name}?`}
          description="O aplicativo deixa de funcionar com a sua conta até você autorizar de novo."
          confirmLabel="Remover acesso"
          destructive
          onCancel={() => setRemoving(null)}
          onConfirm={() => {
            disconnect.mutate(removing.id);
            setRemoving(null);
          }}
        />
      ) : null}
    </SettingsGroup>
  );
}
