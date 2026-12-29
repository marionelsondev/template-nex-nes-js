import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { OAuthScope } from '@app/shared';
import type { Response } from 'express';
import { isRecent, SessionsService } from '../auth/sessions.service.js';
import { ApiError } from '../common/api-error.js';
import { APP_CONFIG, type AppConfig } from '../config/config.module.js';
import { setTenantScope } from '../database/context.js';
import { OAuthAccessService, wwwAuthenticate } from '../oauth/oauth-access.service.js';
import { OAuthError } from '../oauth/oauth-error.js';
import { MembershipsService } from '../tenants/memberships.service.js';
import { type Access, ACCESS, APP_SCOPE, STEP_UP } from './decorators.js';
import { can } from './policy.js';
import { type AuthenticatedRequest, hasSecondFactor, type Principal } from './principal.js';

/**
 * Runs before every route and is closed by default. An `Authorization` header means an application:
 * the cookies of the request are then ignored, so the two ways in never mix.
 */
@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionsService,
    private readonly memberships: MembershipsService,
    private readonly oauth: OAuthAccessService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const read = <T>(key: symbol) =>
      this.reflector.getAllAndOverride<T | undefined>(key, [
        context.getHandler(),
        context.getClass(),
      ]);
    const access = read<Access>(ACCESS);
    if (!access) throw new ApiError('forbidden');
    if (access.kind === 'public') return true;

    const http = context.switchToHttp();
    const request = http.getRequest<AuthenticatedRequest>();
    const response = http.getResponse<Response>();
    const stepUp = Boolean(read<true>(STEP_UP));
    request.principal = request.get('authorization')
      ? await this.application(request, response, read<OAuthScope>(APP_SCOPE), stepUp)
      : await this.person(request, response, access, stepUp);

    const { tenant, userId, app } = request.principal;
    if (access.kind === 'tenant') {
      if (!tenant) throw new ApiError('tenant_required');
      if (!can(tenant.role, access.action, access.resource)) throw new ApiError('forbidden');
      setTenantScope({ tenantId: tenant.id, userId, clientId: app?.clientId });
    }
    return true;
  }

  /** Every 401 says how an application enters. */
  private unauthenticated(response: Response, error?: unknown): ApiError {
    response.setHeader('WWW-Authenticate', wwwAuthenticate(error, this.config));
    return new ApiError('unauthenticated');
  }

  private async person(
    request: AuthenticatedRequest,
    response: Response,
    access: Access,
    stepUp: boolean,
  ): Promise<Principal> {
    const session = await this.sessions.find(request);
    if (!session) throw this.unauthenticated(response);
    const { userId } = session;
    let tenant: Principal['tenant'] = null;
    if (access.kind === 'tenant') {
      const active = await this.memberships.active(userId, session.activeTenantId);
      if (active?.requireMfa && !hasSecondFactor(session.methods))
        throw new ApiError('mfa_required');
      if (active) tenant = { id: active.tenantId, role: active.role };
    }
    if (stepUp && !isRecent(session)) throw new ApiError('reauthentication_required');
    return { userId, session, app: null, tenant };
  }

  private async application(
    request: AuthenticatedRequest,
    response: Response,
    scope: OAuthScope | undefined,
    stepUp: boolean,
  ): Promise<Principal> {
    let access;
    try {
      access = await this.oauth.authenticate(request);
    } catch (error) {
      if (!(error instanceof OAuthError) && !(error instanceof ApiError)) throw error;
      if (error instanceof ApiError && error.code !== 'unauthenticated') throw error;
      throw this.unauthenticated(response, error);
    }
    const { grant, app } = access;
    if (!scope || stepUp || !app.scopes.includes(scope)) throw new ApiError('insufficient_scope');
    // The role of the person now, not the one of the day they authorized the application.
    const membership = await this.memberships.ofGrant(grant);
    if (!membership)
      throw this.unauthenticated(
        response,
        new OAuthError('invalid_token', 'The access token is not valid'),
      );
    return {
      userId: grant.userId,
      session: null,
      app,
      tenant: { id: membership.tenantId, role: membership.role },
    };
  }
}
