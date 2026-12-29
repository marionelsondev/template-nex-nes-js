import { Body, Controller, Get, HttpCode, Param, Post, Req } from '@nestjs/common';
import {
  type ConsentBody,
  consentBodySchema,
  type ConsentResult,
  type ConsentView,
} from '@app/shared';
import type { Request } from 'express';
import { Session, SessionOnly } from '../access/decorators.js';
import type { CurrentSession } from '../access/principal.js';
import { visitorOf } from '../common/visitor.js';
import { ZodPipe } from '../common/zod.pipe.js';
import { AuthorizationService } from './authorization.service.js';

@SessionOnly()
@Controller('oauth/consent/:request')
export class ConsentController {
  constructor(private readonly authorization: AuthorizationService) {}

  @Get()
  view(@Param('request') handle: string, @Session() session: CurrentSession): Promise<ConsentView> {
    return this.authorization.view(handle, session);
  }

  @HttpCode(200)
  @Post()
  decide(
    @Req() request: Request,
    @Param('request') handle: string,
    @Session() session: CurrentSession,
    @Body(new ZodPipe(consentBodySchema)) body: ConsentBody,
  ): Promise<ConsentResult> {
    return this.authorization.decide(handle, session, body, visitorOf(request));
  }
}
