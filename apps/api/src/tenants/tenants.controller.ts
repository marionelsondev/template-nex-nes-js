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
  changeRoleBodySchema,
  type CreateInvitationBody,
  createInvitationBodySchema,
  type CreateTenantBody,
  createTenantBodySchema,
  type InvitationPreview,
  invitationTokenBodySchema,
  type InvitationView,
  type MemberView,
  type MeResponse,
  type Role,
  type UpdateTenantBody,
  updateTenantBodySchema,
} from '@app/shared';
import type { Request, Response } from 'express';
import {
  AllowApps,
  CurrentPrincipal,
  Public,
  Requires,
  Session,
  SessionOnly,
  StepUp,
} from '../access/decorators.js';
import type { CurrentSession, Principal } from '../access/principal.js';
import { ApiError } from '../common/api-error.js';
import { visitorOf } from '../common/visitor.js';
import { IdPipe, ZodPipe } from '../common/zod.pipe.js';
import { InvitationsService } from './invitations.service.js';
import { MembersService } from './members.service.js';
import { TenantsService } from './tenants.service.js';

function actorOf({ userId, tenant }: Principal): { userId: string; role: Role } {
  if (!tenant) throw new ApiError('tenant_required');
  return { userId, role: tenant.role };
}

@Controller()
export class TenantsController {
  constructor(
    private readonly tenants: TenantsService,
    private readonly members: MembersService,
    private readonly invitations: InvitationsService,
  ) {}

  @SessionOnly()
  @Post('tenants')
  create(
    @Res({ passthrough: true }) response: Response,
    @Session() session: CurrentSession,
    @Body(new ZodPipe(createTenantBodySchema)) body: CreateTenantBody,
  ): Promise<MeResponse> {
    return this.tenants.create(response, session, body);
  }

  @SessionOnly()
  @HttpCode(200)
  @Post('tenants/:id/activate')
  activate(
    @Res({ passthrough: true }) response: Response,
    @Session() session: CurrentSession,
    @Param('id', IdPipe) id: string,
  ): Promise<MeResponse> {
    return this.tenants.activate(response, session, id);
  }

  @Requires('update', 'tenant')
  @StepUp()
  @Patch('tenant')
  update(
    @Session() session: CurrentSession,
    @Body(new ZodPipe(updateTenantBodySchema)) body: UpdateTenantBody,
  ): Promise<MeResponse> {
    return this.tenants.update(session, body);
  }

  @Requires('read', 'members')
  @AllowApps('members:read')
  @Get('tenant/members')
  listMembers(@CurrentPrincipal() principal: Principal): Promise<MemberView[]> {
    return this.members.list(actorOf(principal));
  }

  @Requires('update', 'members')
  @StepUp()
  @Patch('tenant/members/:id')
  async changeRole(
    @CurrentPrincipal() principal: Principal,
    @Param('id', IdPipe) id: string,
    @Body(new ZodPipe(changeRoleBodySchema)) { role }: { role: Role },
  ): Promise<MemberView[]> {
    const { userId } = principal;
    await this.members.changeRole(id, role);
    // Who changed their own role sees the list with the new one.
    const own = (await this.members.list(actorOf(principal))).find(({ you }) => you);
    return this.members.list({ userId, role: own?.role ?? 'member' });
  }

  /** `read`: a member may take themself out. The service decides about the others. */
  @Requires('read', 'members')
  @StepUp()
  @HttpCode(204)
  @Delete('tenant/members/:id')
  removeMember(
    @CurrentPrincipal() principal: Principal,
    @Param('id', IdPipe) id: string,
  ): Promise<void> {
    return this.members.remove(principal, id);
  }

  @Requires('read', 'invitations')
  @Get('tenant/invitations')
  listInvitations(): Promise<InvitationView[]> {
    return this.invitations.list();
  }

  @Requires('create', 'invitations')
  @StepUp()
  @Post('tenant/invitations')
  invite(
    @CurrentPrincipal() principal: Principal,
    @Body(new ZodPipe(createInvitationBodySchema)) body: CreateInvitationBody,
  ): Promise<InvitationView> {
    return this.invitations.create(principal, body);
  }

  @Requires('delete', 'invitations')
  @HttpCode(204)
  @Delete('tenant/invitations/:id')
  revokeInvitation(@Param('id', IdPipe) id: string): Promise<void> {
    return this.invitations.revoke(id);
  }

  @Public()
  @HttpCode(200)
  @Post('invitations/preview')
  preview(
    @Req() request: Request,
    @Body(new ZodPipe(invitationTokenBodySchema)) { token }: { token: string },
  ): Promise<InvitationPreview> {
    return this.invitations.preview(token, visitorOf(request));
  }

  @SessionOnly()
  @HttpCode(200)
  @Post('invitations/accept')
  accept(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Session() session: CurrentSession,
    @Body(new ZodPipe(invitationTokenBodySchema)) { token }: { token: string },
  ): Promise<MeResponse> {
    return this.invitations.accept(response, session, token, visitorOf(request));
  }
}
