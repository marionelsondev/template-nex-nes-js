import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { Cookies } from './cookies.js';
import { FlowsService } from './flows.service.js';
import { ProvidersService } from './providers.service.js';
import { RateLimitService } from './rate-limit.service.js';
import { SecondFactorService } from './second-factor.service.js';
import { SecurityEvents } from './security-events.service.js';
import { SessionsService } from './sessions.service.js';

@Module({
  controllers: [AuthController],
  providers: [
    AuthService,
    Cookies,
    FlowsService,
    ProvidersService,
    RateLimitService,
    SecondFactorService,
    SecurityEvents,
    SessionsService,
  ],
  exports: [RateLimitService, SecondFactorService, SecurityEvents, SessionsService],
})
export class AuthModule {}
