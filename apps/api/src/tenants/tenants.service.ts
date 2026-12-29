import { Injectable } from '@nestjs/common';
import type { CreateTenantBody, MeResponse, UpdateTenantBody } from '@app/shared';
import type { Response } from 'express';
import { type CurrentSession, hasSecondFactor } from '../access/principal.js';
import { SessionsService } from '../auth/sessions.service.js';
import { ApiError } from '../common/api-error.js';
import { requireTenantScope } from '../database/context.js';
import { TenantDatabase } from '../database/tenant-database.js';
import { GrantsService } from '../oauth/grants.service.js';
import { audit } from './audit.js';
import { MembershipsService } from './memberships.service.js';
import { lockAndAllow } from './turn.js';

/** Enough for real use, and a stop for who creates them with a script. */
const MAX_OWNED = 20;

@Injectable()
export class TenantsService {
  constructor(
    private readonly db: TenantDatabase,
    private readonly memberships: MembershipsService,
    private readonly sessions: SessionsService,
    private readonly grants: GrantsService,
  ) {}

  async create(
    response: Response,
    session: CurrentSession,
    { name }: CreateTenantBody,
  ): Promise<MeResponse> {
    const { userId } = session;
    const tenantId = await this.db.createTenant(userId, name, MAX_OWNED);
    if (!tenantId)
      throw new ApiError('conflict', {
        message: `Você já é proprietário de ${MAX_OWNED} organizações.`,
      });
    await this.sessions.renew(response, session, { activeTenantId: tenantId });
    return this.memberships.me(userId, tenantId);
  }

  async activate(
    response: Response,
    session: CurrentSession,
    tenantId: string,
  ): Promise<MeResponse> {
    if (!(await this.memberships.find(session.userId, tenantId))) throw new ApiError('not_found');
    await this.sessions.renew(response, session, { activeTenantId: tenantId });
    return this.memberships.me(session.userId, tenantId);
  }

  async update(session: CurrentSession, body: UpdateTenantBody): Promise<MeResponse> {
    const { tenantId } = requireTenantScope();
    // Who turns it on without having it would lose their own access.
    if (body.requireMfa && !hasSecondFactor(session.methods))
      throw new ApiError('mfa_required', {
        message: 'Ative a verificação em duas etapas na sua conta antes de exigi-la de todos.',
      });
    const turnedOn = await this.db.withTenant(async (tx) => {
      await lockAndAllow(tx, 'update', 'tenant');
      const before = await tx.tenant.findUniqueOrThrow({ where: { id: tenantId } });
      await tx.tenant.update({ where: { id: tenantId }, data: body });
      await audit(tx, 'tenant.updated', tenantId, body);
      return Boolean(body.requireMfa) && !before.requireMfa;
    });
    // Those authorized with one step are already refused at every request: this ends them for good.
    if (turnedOn) await this.grants.revokeOfTenant(tenantId);
    return this.memberships.me(session.userId, tenantId);
  }
}
