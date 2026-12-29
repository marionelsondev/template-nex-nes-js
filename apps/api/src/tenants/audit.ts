import type { TenantTx } from '../database/clients.js';
import { currentTransaction, requireTenantScope } from '../database/context.js';

export type AuditAction =
  | 'tenant.updated'
  | 'member.role_changed'
  | 'member.removed'
  | 'member.left'
  | 'invitation.created'
  | 'invitation.revoked'
  | 'invitation.accepted'
  | 'app.created'
  | 'app.deleted';

/** In the same transaction as the change: one does not exist without the other. */
export async function audit(
  tx: TenantTx,
  action: AuditAction,
  targetId: string,
  details: Record<string, string | boolean> = {},
): Promise<void> {
  // Who accepts an invitation has no tenant in the request yet: the one of the transaction counts.
  const { tenantId, userId, clientId } = currentTransaction()?.scope ?? requireTenantScope();
  await tx.auditLog.create({
    data: { tenantId, actorUserId: userId, clientId, action, targetId, details },
  });
}
