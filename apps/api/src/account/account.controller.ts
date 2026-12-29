import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import {
  type ChangePasswordBody,
  changePasswordBodySchema,
  type ConnectedApp,
  type MeResponse,
  type MfaBody,
  mfaBodySchema,
  type RecoveryCodes,
  type SecurityEventView,
  type SecurityView,
  type SessionView,
  type TotpEnrollment,
  type UpdateProfileBody,
  updateProfileBodySchema,
} from '@app/shared';
import type { Request, Response } from 'express';
import { AllowApps, CurrentPrincipal, Session, SessionOnly, StepUp } from '../access/decorators.js';
import type { CurrentSession, Principal } from '../access/principal.js';
import { SecondFactorService } from '../auth/second-factor.service.js';
import { SecurityEvents } from '../auth/security-events.service.js';
import { SessionsService } from '../auth/sessions.service.js';
import { ApiError } from '../common/api-error.js';
import { visitorOf } from '../common/visitor.js';
import { IdPipe, ZodPipe } from '../common/zod.pipe.js';
import { GrantsService } from '../oauth/grants.service.js';
import { MembershipsService } from '../tenants/memberships.service.js';
import { AccountService } from './account.service.js';

@SessionOnly()
@Controller('me')
export class AccountController {
  constructor(
    private readonly account: AccountService,
    private readonly memberships: MembershipsService,
    private readonly sessions: SessionsService,
    private readonly secondFactor: SecondFactorService,
    private readonly events: SecurityEvents,
    private readonly grants: GrantsService,
  ) {}

  @AllowApps('profile:read')
  @Get()
  me(@CurrentPrincipal() { userId, session, app, tenant }: Principal): Promise<MeResponse> {
    return this.memberships.me(
      userId,
      session?.activeTenantId ?? null,
      app && tenant ? tenant.id : undefined,
    );
  }

  @Patch()
  async update(
    @Session() session: CurrentSession,
    @Body(new ZodPipe(updateProfileBodySchema)) body: UpdateProfileBody,
  ): Promise<MeResponse> {
    await this.account.rename(session.userId, body.name);
    return this.memberships.me(session.userId, session.activeTenantId);
  }

  @Get('security')
  security(@Session() session: CurrentSession): Promise<SecurityView> {
    return this.account.security(session.userId);
  }

  @StepUp()
  @HttpCode(204)
  @Post('password')
  changePassword(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Session() session: CurrentSession,
    @Body(new ZodPipe(changePasswordBodySchema)) body: ChangePasswordBody,
  ): Promise<void> {
    return this.account.changePassword(response, session, body.password, visitorOf(request));
  }

  @StepUp()
  @HttpCode(200)
  @Post('mfa/totp')
  async enrollTotp(@Session() { userId }: CurrentSession): Promise<TotpEnrollment> {
    const { user } = await this.memberships.me(userId, null);
    return this.secondFactor.enroll(userId, user.email);
  }

  @StepUp()
  @HttpCode(200)
  @Post('mfa/totp/confirm')
  async confirmTotp(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Session() session: CurrentSession,
    @Body(new ZodPipe(mfaBodySchema)) body: MfaBody,
  ): Promise<RecoveryCodes> {
    const visitor = visitorOf(request);
    return {
      recoveryCodes: await this.account.confirmTotp(response, session, body.code, visitor),
    };
  }

  @StepUp()
  @HttpCode(204)
  @Delete('mfa/totp')
  disableTotp(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Session() session: CurrentSession,
  ): Promise<void> {
    return this.account.disableTotp(response, session, visitorOf(request));
  }

  @StepUp()
  @HttpCode(200)
  @Post('mfa/recovery-codes')
  async replaceRecoveryCodes(
    @Req() request: Request,
    @Session() { userId }: CurrentSession,
  ): Promise<RecoveryCodes> {
    return {
      recoveryCodes: await this.secondFactor.replaceRecoveryCodes(userId, visitorOf(request)),
    };
  }

  @StepUp()
  @HttpCode(204)
  @Delete('identities/:id')
  unlink(
    @Req() request: Request,
    @Session() { userId }: CurrentSession,
    @Param('id', IdPipe) id: string,
  ): Promise<void> {
    return this.account.unlink(userId, id, visitorOf(request));
  }

  @Get('sessions')
  listSessions(@Session() session: CurrentSession): Promise<SessionView[]> {
    return this.sessions.list(session);
  }

  @HttpCode(204)
  @Delete('sessions/:id')
  async revokeSession(
    @Req() request: Request,
    @Session() { userId }: CurrentSession,
    @Param('id', IdPipe) id: string,
  ): Promise<void> {
    if (!(await this.sessions.revoke(userId, id))) throw new ApiError('not_found');
    await this.events.record('session_revoked', userId, visitorOf(request));
  }

  @HttpCode(204)
  @Post('sessions/revoke-others')
  async revokeOtherSessions(
    @Req() request: Request,
    @Session() { id, userId }: CurrentSession,
  ): Promise<void> {
    await this.sessions.revokeAll(userId, id);
    await this.events.record('other_sessions_revoked', userId, visitorOf(request));
  }

  @Get('events')
  listEvents(@Session() { userId }: CurrentSession): Promise<SecurityEventView[]> {
    return this.events.list(userId);
  }

  @Get('apps')
  listApps(@Session() { userId }: CurrentSession): Promise<ConnectedApp[]> {
    return this.grants.list(userId);
  }

  @HttpCode(204)
  @Delete('apps/:id')
  async revokeApp(
    @Req() request: Request,
    @Session() { userId }: CurrentSession,
    @Param('id', IdPipe) id: string,
  ): Promise<void> {
    if (!(await this.grants.revokeByPerson(userId, id, visitorOf(request))))
      throw new ApiError('not_found');
  }
}
