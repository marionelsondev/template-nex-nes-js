import { Injectable } from '@nestjs/common';
import type { MemberView, Role } from '@app/shared';
import { can, canManageMember, rolesAssignableBy } from '../access/policy.js';
import type { Principal } from '../access/principal.js';
import { ApiError } from '../common/api-error.js';
import type { TenantTx } from '../database/clients.js';
import { requireTenantScope } from '../database/context.js';
import { TenantDatabase } from '../database/tenant-database.js';
import { GrantsService } from '../oauth/grants.service.js';
import { audit } from './audit.js';
import { lockAndAllow } from './turn.js';

type Actor = Pick<Principal, 'userId'> & { role: Role };

@Injectable()
export class MembersService {
  constructor(
    private readonly db: TenantDatabase,
    private readonly grants: GrantsService,
  ) {}

  async list(actor: Actor): Promise<MemberView[]> {
    const members = await this.db.withTenant((tx) =>
      tx.membership.findMany({
        include: { user: { select: { id: true, name: true, email: true } } },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      }),
    );
    const owners = members.filter(({ role }) => role === 'owner').length;
    const manages = can(actor.role, 'update', 'members');
    return members.map(({ id, user, role, createdAt }) => {
      const you = user.id === actor.userId;
      const lastOwner = role === 'owner' && owners === 1;
      const manageable = manages && canManageMember(actor.role, role as Role) && !lastOwner;
      return {
        id,
        user,
        role: role as Role,
        joinedAt: createdAt.toISOString(),
        you,
        canChangeRole: manageable,
        canRemove: manageable || (you && !lastOwner),
      };
    });
  }

  private async find(tx: TenantTx, id: string) {
    const member = await tx.membership.findUnique({ where: { id } });
    if (!member) throw new ApiError('not_found');
    return { ...member, role: member.role as Role };
  }

  /** Only after the lock: two owners leaving together would leave none. */
  private async keepAnOwner(tx: TenantTx, target: { role: Role }): Promise<void> {
    if (target.role === 'owner' && (await tx.membership.count({ where: { role: 'owner' } })) < 2)
      throw new ApiError('last_owner');
  }

  private async revokeInvitationsOf(tx: TenantTx, userId: string, except: Role[]): Promise<void> {
    await tx.invitation.updateMany({
      where: {
        invitedByUserId: userId,
        role: { notIn: except },
        acceptedAt: null,
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });
  }

  async changeRole(id: string, role: Role): Promise<void> {
    await this.db.withTenant(async (tx) => {
      const own = await lockAndAllow(tx, 'update', 'members');
      const target = await this.find(tx, id);
      if (!canManageMember(own, target.role) || !rolesAssignableBy(own).includes(role))
        throw new ApiError('forbidden');
      if (target.role === role) return;
      await this.keepAnOwner(tx, target);
      await tx.membership.update({ where: { id }, data: { role } });
      // Neither do the invitations they sent give more than they may give now.
      await this.revokeInvitationsOf(tx, target.userId, rolesAssignableBy(role));
      await audit(tx, 'member.role_changed', target.userId, { from: target.role, to: role });
    });
  }

  /** Anyone may leave; taking out somebody else requires managing them. */
  async remove(actor: Pick<Principal, 'userId'>, id: string): Promise<void> {
    const removed = await this.db.withTenant(async (tx) => {
      const own = await lockAndAllow(tx, 'read', 'members');
      const target = await this.find(tx, id);
      const leaving = target.userId === actor.userId;
      if (!leaving && !canManageMember(own, target.role)) throw new ApiError('forbidden');
      await this.keepAnOwner(tx, target);
      await tx.membership.delete({ where: { id } });
      // What they invited goes with them.
      await this.revokeInvitationsOf(tx, target.userId, []);
      await audit(tx, leaving ? 'member.left' : 'member.removed', target.userId);
      return target.userId;
    });
    await this.grants.revokeOfMember(requireTenantScope().tenantId, removed);
  }
}
