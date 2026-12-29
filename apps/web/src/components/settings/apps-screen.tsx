'use client';

import type { AppView } from '@app/shared/web';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AppWindow, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/base/empty-state';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { formatDateTime } from '@/components/fields';
import { PageActions } from '@/components/layout/page-trail';
import { useToast } from '@/components/layout/toast-provider';
import { appKinds, CreateAppDialog } from '@/components/settings/create-app-dialog';
import { Loaded } from '@/components/settings/loaded';
import { useConfirmedMutation } from '@/components/settings/reauthentication';
import { RowMenu } from '@/components/settings/row-menu';
import { SettingsGroup } from '@/components/settings/settings-group';
import { SettingsPage } from '@/components/settings/settings-page';
import { SettingsRow } from '@/components/settings/settings-row';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { errorText } from '@/lib/api-client';
import { appsQuery, removeApp } from '@/lib/apps-api';
import { scopeLabels } from '@/lib/labels';

/** Settings, Aplicativos: the programs that use the API in the name of who authorizes them. */
export function AppsScreen() {
  return (
    <SettingsPage title="Aplicativos" requires="canManageApps">
      <AppsGroup />
    </SettingsPage>
  );
}

function AppsGroup() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const apps = useQuery(appsQuery);
  const [creating, setCreating] = useState(false);
  const [removing, setRemoving] = useState<AppView | null>(null);
  const reload = () => queryClient.invalidateQueries({ queryKey: appsQuery.queryKey });
  const remove = useConfirmedMutation({
    mutationFn: removeApp,
    onSuccess: () => toast({ message: 'Aplicativo removido.' }),
    onError: (error) => toast({ message: errorText(error), problem: true }),
    onSettled: reload,
  });
  return (
    <SettingsGroup title="Aplicativos OAuth" icon={AppWindow} padded={false}>
      <PageActions>
        <Button onClick={() => setCreating(true)}>
          <Plus aria-hidden="true" />
          Criar aplicativo
        </Button>
      </PageActions>
      <Loaded query={apps}>
        {(list) =>
          list.length ? (
            <ul className="divide-line divide-y">
              {list.map((app) => (
                <li key={app.id}>
                  <SettingsRow
                    title={
                      <>
                        {app.name}
                        <Badge variant="outline">{appKinds[app.kind].label}</Badge>
                      </>
                    }
                    details={[
                      <>
                        ID do cliente: <code className="font-mono">{app.id}</code>
                      </>,
                      `Volta para: ${app.redirectUris.join(', ')}`,
                      app.scopes.map((scope) => scopeLabels[scope]).join('; '),
                      `Criado em ${formatDateTime(app.createdAt)}`,
                    ]}
                  >
                    <RowMenu
                      name={app.name}
                      busy={remove.isPending}
                      label="Remover"
                      icon={Trash2}
                      onSelect={() => setRemoving(app)}
                    />
                  </SettingsRow>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={AppWindow} title="Nenhum aplicativo" headingLevel={3}>
              Crie um para outro sistema usar a API em nome das pessoas.
            </EmptyState>
          )
        }
      </Loaded>
      {creating ? (
        <CreateAppDialog onClose={() => setCreating(false)} onCreated={() => void reload()} />
      ) : null}
      {removing ? (
        <ConfirmDialog
          open
          title={`Remover ${removing.name}?`}
          description="Quem autorizou este aplicativo deixa de conseguir usar. Não dá para desfazer."
          confirmLabel="Remover"
          destructive
          onCancel={() => setRemoving(null)}
          onConfirm={() => {
            remove.mutate(removing.id);
            setRemoving(null);
          }}
        />
      ) : null}
    </SettingsGroup>
  );
}
