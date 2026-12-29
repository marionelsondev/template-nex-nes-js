import { Inject, Injectable } from '@nestjs/common';
import type {
  CreateInvitationBody,
  InvitationPreview,
  InvitationView,
  MeResponse,
  Role,
} from '@app/shared';
import type { Response } from 'express';
import { rolesAssignableBy } from '../access/policy.js';
import type { CurrentSession, Principal } from '../access/principal.js';
import { RateLimitService } from '../auth/rate-limit.service.js';
import { SessionsService } from '../auth/sessions.service.js';
import { ApiError } from '../common/api-error.js';
import type { Visitor } from '../common/visitor.js';
import { APP_CONFIG, type AppConfig } from '../config/config.module.js';
import { randomToken, sha256 } from '../crypto/crypto.service.js';
import { requireTenantScope } from '../database/context.js';
import { TenantDatabase } from '../database/tenant-database.js';
import { EmailService } from '../email/email.service.js';
import { messages } from '../email/messages.js';
import type { Invitation } from '../generated/prisma/client.js';
import { GrantsService } from '../oauth/grants.service.js';
import { audit } from './audit.js';
import { MembershipsService } from './memberships.service.js';
import { lockAndAllow, lockTenant } from './turn.js';

const DAYS_7 = 7 * 24 * 60 * 60 * 1000;

const toView = (invitation: Invitation): InvitationView => ({
  id: invitation.id,
  email: invitation.email,
  role: invitation.role as Role,
  createdAt: invitation.createdAt.toISOString(),
  expiresAt: invitation.expiresAt.toISOString(),
});

const pending = () => ({ acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } });

@Injectable()
export class InvitationsService {
  constructor(
    private readonly db: TenantDatabase,
    private readonly memberships: MembershipsService,
    private readonly sessions: SessionsService,
    private readonly grants: GrantsService,
    private readonly limits: RateLimitService,
    private readonly email: EmailService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async list(): Promise<InvitationView[]> {
    const invitations = await this.db.withTenant((tx) =>
      tx.invitation.findMany({ where: pending(), orderBy: { createdAt: 'desc' } }),
    );
    return invitations.map(toView);
  }

  async create(
    { userId }: Pick<Principal, 'userId'>,
    { email, role }: CreateInvitationBody,
  ): Promise<InvitationView> {
    const { tenantId } = requireTenantScope();
    await this.limits.hit('invitation:tenant', tenantId);
    // Tenants cost nothing to create: without these two, each one would bring its own quota.
    await this.limits.hit('invitation:user', userId);
    await this.limits.hit('invitation:email', email);
    const token = randomToken();
    const { invitation, tenant, inviter } = await this.db.withTenant(async (tx) => {
      const own = await lockAndAllow(tx, 'create', 'invitations');
      if (!rolesAssignableBy(own).includes(role)) throw new ApiError('forbidden');
      const member = await tx.membership.findFirst({ where: { user: { email } } });
      if (member) throw new ApiError('conflict', { message: 'Esta pessoa já é da organização.' });
      // A new invitation replaces the one before: only one link works.
      await tx.invitation.updateMany({
        where: { email, ...pending() },
        data: { revokedAt: new Date() },
      });
      const created = await tx.invitation.create({
        data: {
          tenantId,
          email,
          role,
          tokenHash: sha256(token),
          invitedByUserId: userId,
          expiresAt: new Date(Date.now() + DAYS_7),
        },
      });
      await audit(tx, 'invitation.created', created.id, { role });
      return {
        invitation: created,
        tenant: await tx.tenant.findUniqueOrThrow({ where: { id: tenantId } }),
        inviter: await tx.user.findUniqueOrThrow({
          where: { id: userId },
          select: { name: true },
        }),
      };
    });
    // After `#`: this part of an address never reaches servers, logs or the Referer.
    const url = `${this.config.WEB_URL}/invite#${token}`;
    this.email.send(email, messages.invitation(inviter.name, tenant.name, url));
    return toView(invitation);
  }

  async revoke(id: string): Promise<void> {
    await this.db.withTenant(async (tx) => {
      await lockAndAllow(tx, 'delete', 'invitations');
      const { count } = await tx.invitation.updateMany({
        where: { id, ...pending() },
        data: { revokedAt: new Date() },
      });
      if (!count) throw new ApiError('not_found');
      await audit(tx, 'invitation.revoked', id);
    });
  }

  private async find(token: string): Promise<Invitation> {
    const invitation = await this.db.findInvitation(sha256(token));
    if (
      !invitation ||
      invitation.acceptedAt ||
      invitation.revokedAt ||
      invitation.expiresAt <= new Date()
    )
      throw new ApiError('invitation_invalid');
    return invitation;
  }

  async preview(token: string, visitor: Visitor): Promise<InvitationPreview> {
    await this.limits.hitIp('invitation:ip', visitor.ip);
    const { tenantId, email, role, invitedByUserId } = await this.find(token);
    return this.db.forTenant({ tenantId, userId: null }, async (tx) => {
      const tenant = await tx.tenant.findUniqueOrThrow({ where: { id: tenantId } });
      const inviter = await tx.user.findUnique({
        where: { id: invitedByUserId },
        select: { name: true },
      });
      return {
        tenantName: tenant.name,
        role: role as Role,
        email,
        invitedBy: inviter?.name ?? null,
      };
    });
  }

  /** Only the invited address accepts: a forwarded link lets nobody else in. */
  async accept(
    response: Response,
    session: CurrentSession,
    token: string,
    visitor: Visitor,
  ): Promise<MeResponse> {
    await this.limits.hitIp('invitation:ip', visitor.ip);
    const { id, tenantId, email, role } = await this.find(token);
    const { userId } = session;
    const { user } = await this.memberships.me(userId, null);
    if (user.email !== email) throw new ApiError('invitation_email_mismatch');
    await this.db.forTenant({ tenantId, userId }, async (tx) => {
      // The same order as a removal or a new role, which revoke invitations: neither blocks the other.
      await lockTenant(tx);
      const { count } = await tx.invitation.updateMany({
        where: { id, ...pending() },
        data: { acceptedAt: new Date() },
      });
      if (count !== 1) throw new ApiError('invitation_invalid');
      if (!(await tx.membership.findFirst({ where: { userId } }))) {
        // Whoever was here before comes back without applications, even if ending them failed then.
        await this.grants.revokeOfMember(tenantId, userId);
        await tx.membership.create({ data: { tenantId, userId, role } });
      }
      await audit(tx, 'invitation.accepted', id, { role });
    });
    await this.sessions.renew(response, session, { activeTenantId: tenantId });
    return this.memberships.me(userId, tenantId);
  }
}
