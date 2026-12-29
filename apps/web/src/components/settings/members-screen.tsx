'use client';

import type { MemberView, Role } from '@app/shared/web';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { LogOut, UserRoundX, UsersRound } from 'lucide-react';
import { useState } from 'react';
import { useMe } from '@/components/access-context';
import { NameAvatar } from '@/components/base/name-avatar';
import { OptionSelect } from '@/components/base/option-select';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { useToast } from '@/components/layout/toast-provider';
import { InvitationsGroup } from '@/components/settings/invitations-group';
import { Loaded } from '@/components/settings/loaded';
import { useConfirmedMutation } from '@/components/settings/reauthentication';
import { RowMenu } from '@/components/settings/row-menu';
import { SettingsGroup } from '@/components/settings/settings-group';
import { SettingsPage } from '@/components/settings/settings-page';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { appHome, meQueryKey } from '@/lib/access';
import { errorText } from '@/lib/api-client';
import { startFresh } from '@/lib/auth-client';
import { roleLabel } from '@/lib/labels';
import { changeRole, membersQuery, removeMember } from '@/lib/tenants-api';

/** Settings, Usuários: who is in the organization, and the invitations of who may come. */
export function MembersScreen() {
  const { permissions } = useMe();
  return (
    <SettingsPage title="Usuários">
      <MembersGroup assignableRoles={permissions?.assignableRoles ?? []} />
      {permissions?.canManageMembers ? (
        <InvitationsGroup assignableRoles={permissions.assignableRoles} />
      ) : null}
    </SettingsPage>
  );
}

/** What was asked and waits for a yes. */
type Asked = { member: MemberView; role?: Role };

function MembersGroup({ assignableRoles }: { assignableRoles: Role[] }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const members = useQuery(membersQuery);
  const [asked, setAsked] = useState<Asked | null>(null);
  const onError = (error: Error) => toast({ message: errorText(error), problem: true });

  const change = useConfirmedMutation({
    mutationFn: changeRole,
    onError,
    onSuccess: (list) => {
      queryClient.setQueryData(membersQuery.queryKey, list);
      // It may have been one's own.
      void queryClient.invalidateQueries({ queryKey: meQueryKey });
      toast({ message: 'Papel alterado.' });
    },
  });
  const remove = useConfirmedMutation({
    mutationFn: (member: MemberView) => removeMember(member.id),
    onError,
    onSuccess: (_, member) => {
      if (member.you) return startFresh(queryClient, appHome);
      toast({ message: `${member.user.name} saiu da organização.` });
      return queryClient.invalidateQueries({ queryKey: membersQuery.queryKey });
    },
  });
  const busy = change.isPending || remove.isPending;

  return (
    <SettingsGroup
      icon={UsersRound}
      title={members.data ? `Membros (${members.data.length})` : 'Membros'}
      padded={false}
    >
      <Loaded query={members}>
        {(list) => (
          <div className="phone:rounded-none phone:*:bg-transparent overflow-hidden rounded-xl">
            {/* On the phone, the role and the options go under the name. */}
            <Table className="phone:block">
              <TableHeader className="sr-only">
                <TableRow>
                  <TableHead>Usuário</TableHead>
                  <TableHead>Papel</TableHead>
                  <TableHead>Opções</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="phone:block">
                {list.map((member) => (
                  <TableRow
                    key={member.id}
                    className="phone:grid phone:grid-cols-[1fr_auto] phone:items-center phone:pb-3"
                  >
                    <TableCell className="phone:col-span-2 phone:!h-auto w-full">
                      <div className="flex min-w-44 items-center gap-3 py-3">
                        <NameAvatar
                          name={member.user.name}
                          seed={member.user.id}
                          className="size-8 rounded-lg text-xs"
                        />
                        <div className="min-w-0 wrap-anywhere whitespace-normal">
                          <p className="leading-4 font-medium">
                            {member.user.name}
                            {member.you ? ' (você)' : null}
                          </p>
                          <p className="text-muted-foreground mt-1 text-xs leading-[14px]">
                            {member.user.email}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="phone:grid phone:!h-auto phone:content-center phone:pl-16">
                      {member.canChangeRole ? (
                        <OptionSelect
                          size="sm"
                          aria-label={`Papel de ${member.user.name}`}
                          value={member.role}
                          placeholder={roleLabel(member.role)}
                          disabled={busy}
                          options={assignableRoles.map((role) => ({
                            value: role,
                            label: roleLabel(role),
                          }))}
                          onValueChange={(role) => setAsked({ member, role: role as Role })}
                        />
                      ) : (
                        roleLabel(member.role)
                      )}
                    </TableCell>
                    <TableCell className="phone:!h-auto">
                      {member.canRemove ? (
                        <div className="flex justify-end">
                          <RowMenu
                            name={member.user.name}
                            busy={busy}
                            label={member.you ? 'Sair da organização' : 'Remover'}
                            icon={member.you ? LogOut : UserRoundX}
                            onSelect={() => setAsked({ member })}
                          />
                        </div>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Loaded>
      {asked ? (
        <ConfirmDialog
          open
          {...confirmationOf(asked)}
          onCancel={() => setAsked(null)}
          onConfirm={() => {
            const { member, role } = asked;
            setAsked(null);
            if (role) change.mutate({ id: member.id, role });
            else remove.mutate(member);
          }}
        />
      ) : null}
    </SettingsGroup>
  );
}

function confirmationOf({ member, role }: Asked) {
  if (role)
    return {
      title: `Mudar o papel de ${member.user.name}?`,
      description: `O papel passa de ${roleLabel(member.role)} para ${roleLabel(role)}.`,
      confirmLabel: 'Mudar papel',
    };
  if (member.you)
    return {
      title: 'Sair da organização?',
      description: 'Você perde o acesso agora. Para voltar, precisa de um novo convite.',
      confirmLabel: 'Sair',
      destructive: true,
    };
  return {
    title: `Remover ${member.user.name}?`,
    description: 'A pessoa perde o acesso a esta organização agora. A conta dela continua.',
    confirmLabel: 'Remover',
    destructive: true,
  };
}
