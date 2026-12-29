import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { OAuthModule } from '../oauth/oauth.module.js';
import { MembershipsModule } from '../tenants/memberships.module.js';
import { AccountController } from './account.controller.js';
import { AccountService } from './account.service.js';

@Module({
  imports: [AuthModule, OAuthModule, MembershipsModule],
  controllers: [AccountController],
  providers: [AccountService],
})
export class AccountModule {}
