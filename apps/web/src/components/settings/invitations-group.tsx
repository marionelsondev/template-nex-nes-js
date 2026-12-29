'use client';

import type { InvitationView, Role } from '@app/shared/web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ban, Mail, Plus } from 'lucide-react';
import { useState } from 'react';
import { AuthField, formText } from '@/components/auth/auth-fields';
import { FieldLabel } from '@/components/base/field-label';
import { OptionSelect } from '@/components/base/option-select';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { formatDateTime } from '@/components/fields';
import { PageActions } from '@/components/layout/page-trail';
import { useToast } from '@/components/layout/toast-provider';
import { Loaded } from '@/components/settings/loaded';
import { useConfirmedMutation } from '@/components/settings/reauthentication';
import { RowMenu } from '@/components/settings/row-menu';
import { SettingsGroup } from '@/components/settings/settings-group';
import { SettingsRow } from '@/components/settings/settings-row';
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
import { fieldError } from '@/lib/field-errors';
import { roleLabel } from '@/lib/labels';
import { createInvitation, invitationsQuery, revokeInvitation } from '@/lib/tenants-api';

/** The invitations still waiting, and the button of the page that makes another one. */
export function InvitationsGroup({ assignableRoles }: { assignableRoles: Role[] }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const invitations = useQuery(invitationsQuery);
  const [inviting, setInviting] = useState(false);
  const [revoking, setRevoking] = useState<InvitationView | null>(null);
  const reload = () => queryClient.invalidateQueries({ queryKey: invitationsQuery.queryKey });
  const revoke = useMutation({
    mutationFn: revokeInvitation,
    onSuccess: () => toast({ message: 'Convite cancelado.' }),
    onError: (error) => toast({ message: errorText(error), problem: true }),
    onSettled: reload,
  });

  return (
    <SettingsGroup title="Convites pendentes" icon={Mail} padded={false}>
      <PageActions>
        <Button onClick={() => setInviting(true)}>
          <Plus aria-hidden="true" />
          Convidar
        </Button>
      </PageActions>
      <Loaded query={invitations}>
        {(list) =>
          list.length ? (
            <ul className="divide-line divide-y">
              {list.map((invitation) => (
                <li key={invitation.id}>
                  <SettingsRow
                    title={invitation.email}
                    details={[
                      `${roleLabel(invitation.role)} · vale até ${formatDateTime(invitation.expiresAt)}`,
                    ]}
                  >
                    <RowMenu
                      name={invitation.email}
                      busy={revoke.isPending}
                      label="Cancelar convite"
                      icon={Ban}
                      onSelect={() => setRevoking(invitation)}
                    />
                  </SettingsRow>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground p-5 text-sm">Nenhum convite pendente.</p>
          )
        }
      </Loaded>
      {inviting ? (
        <InviteDialog
          assignableRoles={assignableRoles}
          onClose={() => setInviting(false)}
          onCreated={(invitation) => {
            setInviting(false);
            void reload();
            toast({ message: `Convite enviado para ${invitation.email}.` });
          }}
        />
      ) : null}
      {revoking ? (
        <ConfirmDialog
          open
          title="Cancelar o convite?"
          description={`O link enviado para ${revoking.email} deixa de funcionar.`}
          confirmLabel="Cancelar convite"
          destructive
          onCancel={() => setRevoking(null)}
          onConfirm={() => {
            revoke.mutate(revoking.id);
            setRevoking(null);
          }}
        />
      ) : null}
    </SettingsGroup>
  );
}

function InviteDialog({
  assignableRoles,
  onClose,
  onCreated,
}: {
  assignableRoles: Role[];
  onClose: () => void;
  onCreated: (invitation: InvitationView) => void;
}) {
  // The API lists them from the one that allows most to the one that allows least.
  const [role, setRole] = useState(assignableRoles.at(-1)!);
  const create = useConfirmedMutation({ mutationFn: createInvitation, onSuccess: onCreated });
  const busy = create.isPending;
  const emailError = fieldError(create.error, 'email') ?? undefined;
  return (
    <Dialog open onOpenChange={(open) => (open || busy ? undefined : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Convidar</DialogTitle>
          <DialogDescription>Informe o e-mail e o papel da pessoa.</DialogDescription>
        </DialogHeader>
        <form
          method="post"
          noValidate
          className="flex min-h-0 flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            if (busy) return;
            const email = formText(new FormData(event.currentTarget), 'email').trim();
            create.mutate({ email, role });
          }}
        >
          <div className="phone:px-5 space-y-4 overflow-y-auto px-6 py-3">
            {create.error && !emailError ? (
              <Alert variant="destructive">{errorText(create.error)}</Alert>
            ) : null}
            <AuthField
              id="invite-email"
              label="E-mail"
              name="email"
              type="email"
              autoComplete="off"
              autoCapitalize="none"
              required
              error={emailError}
            />
            <div className="space-y-1.5">
              <FieldLabel
                htmlFor="invite-role"
                required
                className="text-ink-muted phone:text-sm text-xs"
              >
                Papel
              </FieldLabel>
              <OptionSelect
                id="invite-role"
                className="h-10 w-full"
                value={role}
                options={assignableRoles.map((option) => ({
                  value: option,
                  label: roleLabel(option),
                }))}
                onValueChange={(next) => setRole(next as Role)}
                aria-required
              />
            </div>
            <p className="text-muted-foreground text-sm">
              Enviamos um link por e-mail. Só quem tem esse e-mail pode aceitar.
            </p>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" disabled={busy}>
                Cancelar
              </Button>
            </DialogClose>
            <Button type="submit" disabled={busy} aria-busy={busy}>
              Enviar convite
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
