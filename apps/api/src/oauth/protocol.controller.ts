import { Controller, Get, HttpCode, Post, Query, Req, Res, UseFilters } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Public } from '../access/decorators.js';
import { RateLimitService } from '../auth/rate-limit.service.js';
import { SessionsService } from '../auth/sessions.service.js';
import { visitorOf } from '../common/visitor.js';
import { AuthorizationService } from './authorization.service.js';
import { OAuthErrorFilter } from './oauth-error.js';
import { TokenService } from './token.service.js';

/** Called by applications, which prove who they are in each request. Only `authorize` is a browser. */
@Public()
@UseFilters(OAuthErrorFilter)
@Controller('oauth')
export class ProtocolController {
  constructor(
    private readonly authorization: AuthorizationService,
    private readonly tokens: TokenService,
    private readonly sessions: SessionsService,
    private readonly limits: RateLimitService,
  ) {}

  private admit(request: Request): Promise<void> {
    return this.limits.hitIp('oauth:ip', visitorOf(request).ip);
  }

  @Post('par')
  async push(@Req() request: Request) {
    await this.admit(request);
    return this.authorization.push(request);
  }

  @Get('authorize')
  async authorize(
    @Req() request: Request,
    @Res() response: Response,
    @Query('client_id') clientId: unknown,
    @Query('request_uri') requestUri: unknown,
  ): Promise<void> {
    await this.admit(request);
    const session = await this.sessions.find(request);
    response.redirect(303, await this.authorization.begin(clientId, requestUri, session));
  }

  @HttpCode(200)
  @Post('token')
  async token(@Req() request: Request) {
    await this.admit(request);
    return this.tokens.token(request);
  }

  @HttpCode(200)
  @Post('revoke')
  async revoke(@Req() request: Request): Promise<void> {
    await this.admit(request);
    await this.tokens.revoke(request);
  }

  @HttpCode(200)
  @Post('introspect')
  async introspect(@Req() request: Request) {
    await this.admit(request);
    return this.tokens.introspect(request);
  }
}
