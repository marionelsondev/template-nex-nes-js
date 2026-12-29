import { Injectable } from '@nestjs/common';
import type { MeResponse, Role } from '@app/shared';
import { permissionsOf } from '../access/policy.js';
import { ApiError } from '../common/api-error.js';
import { TenantDatabase } from '../database/tenant-database.js';
import type { OAuthGrant } from '../generated/prisma/client.js';

export interface ActiveMembership {
  tenantId: string;
  name: string;
  requireMfa: boolean;
  role: Role;
}

/** Which tenants a person belongs to. Read on every request: a removal or a new role works at once. */
@Injectable()
export class MembershipsService {
  constructor(private readonly db: TenantDatabase) {}

  async listOf(userId: string): Promise<ActiveMembership[]> {
    const memberships = await this.db.forPerson(userId, (tx) =>
      tx.membership.findMany({
        where: { userId },
        include: { tenant: true },
        orderBy: { createdAt: 'asc' },
      }),
    );
    return memberships.map(({ tenant, role }) => ({
      tenantId: tenant.id,
      name: tenant.name,
      requireMfa: tenant.requireMfa,
      role: role as Role,
    }));
  }

  async find(userId: string, tenantId: string): Promise<ActiveMembership | null> {
    return (await this.listOf(userId)).find((one) => one.tenantId === tenantId) ?? null;
  }

  /** What an authorization still reaches: a tenant that requires two steps also requires them of it. */
  async ofGrant({
    userId,
    grantedFor,
    secondFactor,
  }: Pick<OAuthGrant, 'userId' | 'grantedFor' | 'secondFactor'>): Promise<ActiveMembership | null> {
    const membership = await this.find(userId, grantedFor);
    return membership?.requireMfa && !secondFactor ? null : membership;
  }

  /** The one in use in the session; without it (or after being removed from it), the oldest one. */
  async active(userId: string, preferred: string | null): Promise<ActiveMembership | null> {
    const all = await this.listOf(userId);
    return all.find(({ tenantId }) => tenantId === preferred) ?? all[0] ?? null;
  }

  /** `only`: what an application sees, which is just the tenant it was authorized for. */
  async me(userId: string, preferred: string | null, only?: string): Promise<MeResponse> {
    const user = await this.db.forPerson(userId, (tx) =>
      tx.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true } }),
    );
    if (!user) throw new ApiError('unauthenticated');
    const all = (await this.listOf(userId)).filter(({ tenantId }) => !only || tenantId === only);
    const current = all.find(({ tenantId }) => tenantId === preferred) ?? all[0];
    return {
      user,
      tenant: current
        ? {
            id: current.tenantId,
            name: current.name,
            requireMfa: current.requireMfa,
            role: current.role,
          }
        : null,
      tenants: all.map(({ tenantId, name, role }) => ({ id: tenantId, name, role })),
      permissions: current ? permissionsOf(current.role) : null,
    };
  }
}
