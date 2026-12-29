import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { OAuthModule } from '../oauth/oauth.module.js';
import { InvitationsService } from './invitations.service.js';
import { MembersService } from './members.service.js';
import { MembershipsModule } from './memberships.module.js';
import { TenantsController } from './tenants.controller.js';
import { TenantsService } from './tenants.service.js';

@Module({
  imports: [AuthModule, OAuthModule, MembershipsModule],
  controllers: [TenantsController],
  providers: [TenantsService, MembersService, InvitationsService],
})
export class TenantsModule {}
