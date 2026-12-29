import type { Role } from '@app/shared';
import { type Action, can, type Resource } from '../access/policy.js';
import { ApiError } from '../common/api-error.js';
import type { TenantTx } from '../database/clients.js';
import { currentTransaction, requireTenantScope } from '../database/context.js';

const scopeNow = () => currentTransaction()?.scope ?? requireTenantScope();

/** One change of people at a time in the tenant, until the transaction ends. */
export async function lockTenant(tx: TenantTx): Promise<void> {
  await tx.$queryRaw`SELECT id FROM tenants WHERE id = ${scopeNow().tenantId}::uuid FOR UPDATE`;
}

/**
 * For what only some roles do. The guard read the role before this request waited its turn, and the
 * person may have lost it, or left, in the meantime. Gives the role they have now.
 */
export async function lockAndAllow(
  tx: TenantTx,
  action: Action,
  resource: Resource,
): Promise<Role> {
  await lockTenant(tx);
  const { userId } = scopeNow();
  const own = userId && (await tx.membership.findFirst({ where: { userId } }));
  if (!own || !can(own.role as Role, action, resource)) throw new ApiError('forbidden');
  return own.role as Role;
}
