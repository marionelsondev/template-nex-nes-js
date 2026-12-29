import { Injectable } from '@nestjs/common';
import type { ConnectedApp, OAuthScope } from '@app/shared';
import type { Visitor } from '../common/visitor.js';
import { SecurityEvents } from '../auth/security-events.service.js';
import { sha256 } from '../crypto/crypto.service.js';
import { AuthDatabase } from '../database/auth-database.js';
import { TenantDatabase } from '../database/tenant-database.js';
import type { OAuthGrant } from '../generated/prisma/client.js';

type RevokedReason =
  'person' | 'application' | 'code_reuse' | 'refresh_reuse' | 'member_removed' | 'mfa_required';

export const isGrantAlive = (grant: OAuthGrant): boolean =>
  !grant.revokedAt && grant.expiresAt > new Date();

/** What people authorized. Ending a grant ends every token of it, at once. */
@Injectable()
export class GrantsService {
  constructor(
    private readonly db: AuthDatabase,
    private readonly tenants: TenantDatabase,
    private readonly events: SecurityEvents,
  ) {}

  private async revokeWhere(
    where: { id?: string; userId?: string; grantedFor?: string },
    reason: RevokedReason,
  ): Promise<number> {
    const { count } = await this.db.client.oAuthGrant.updateMany({
      where: { ...where, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: reason },
    });
    return count;
  }

  revoke(id: string, reason: RevokedReason): Promise<number> {
    return this.revokeWhere({ id }, reason);
  }

  revokeOfMember(tenantId: string, userId: string): Promise<number> {
    return this.revokeWhere({ grantedFor: tenantId, userId }, 'member_removed');
  }

  revokeOfTenant(tenantId: string): Promise<number> {
    return this.revokeWhere({ grantedFor: tenantId }, 'mfa_required');
  }

  /** The token, only while it, its grant, its application and its person are all valid. */
  async findLiveToken(token: string) {
    const found = await this.db.client.oAuthToken.findUnique({
      where: { tokenHash: sha256(token) },
      include: { grant: { include: { client: true, user: true } } },
    });
    if (!found || found.usedAt || found.expiresAt <= new Date()) return null;
    const { grant } = found;
    return isGrantAlive(grant) && !grant.client.disabledAt && !grant.user.disabledAt ? found : null;
  }

  /** A code or a refresh token used twice: one of the two is a thief, so nobody keeps the access. */
  async revokeAfterReuse(
    grant: { id: string; userId: string },
    reason: 'code_reuse' | 'refresh_reuse',
    visitor: Visitor,
  ): Promise<void> {
    if (await this.revoke(grant.id, reason))
      await this.events.record('oauth_reuse_detected', grant.userId, visitor, {
        grantId: grant.id,
      });
  }

  async list(userId: string): Promise<ConnectedApp[]> {
    const [grants, tenants] = await Promise.all([
      this.db.client.oAuthGrant.findMany({
        // Without a token, the application never came back with the code: it has no access to show.
        where: { userId, revokedAt: null, expiresAt: { gt: new Date() }, tokens: { some: {} } },
        include: { client: true },
        orderBy: { createdAt: 'desc' },
        take: 200,
      }),
      this.tenants.forPerson(userId, (tx) => tx.tenant.findMany()),
    ]);
    return grants.map((grant) => ({
      id: grant.id,
      name: grant.client.name,
      tenantName: tenants.find(({ id }) => id === grant.grantedFor)?.name ?? '',
      scopes: grant.scopes as OAuthScope[],
      createdAt: grant.createdAt.toISOString(),
      lastUsedAt: grant.lastUsedAt?.toISOString() ?? null,
    }));
  }

  async revokeByPerson(userId: string, id: string, visitor: Visitor): Promise<boolean> {
    const count = await this.revokeWhere({ id, userId }, 'person');
    if (count) await this.events.record('app_revoked', userId, visitor);
    return count === 1;
  }
}
