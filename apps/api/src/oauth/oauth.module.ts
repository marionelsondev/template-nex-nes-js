import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { MembershipsModule } from '../tenants/memberships.module.js';
import { AppsController } from './apps.controller.js';
import { AppsService } from './apps.service.js';
import { AuthorizationService } from './authorization.service.js';
import { ClientAuthService } from './client-auth.service.js';
import { ConsentController } from './consent.controller.js';
import { DpopService } from './dpop.service.js';
import { GrantsService } from './grants.service.js';
import { MetadataController } from './metadata.controller.js';
import { OAuthAccessService } from './oauth-access.service.js';
import { ProtocolController } from './protocol.controller.js';
import { TokenService } from './token.service.js';

@Module({
  imports: [AuthModule, MembershipsModule],
  controllers: [AppsController, ConsentController, MetadataController, ProtocolController],
  providers: [
    AppsService,
    AuthorizationService,
    ClientAuthService,
    DpopService,
    GrantsService,
    OAuthAccessService,
    TokenService,
  ],
  exports: [GrantsService, OAuthAccessService],
})
export class OAuthModule {}
