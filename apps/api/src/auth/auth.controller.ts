import { Body, Controller, Get, HttpCode, Param, Post, Query, Req, Res } from '@nestjs/common';
import {
  type AuthOptions,
  type AuthStep,
  type ConfirmCodeBody,
  confirmCodeBodySchema,
  type ForgotPasswordBody,
  forgotPasswordBodySchema,
  type MfaBody,
  mfaBodySchema,
  type ReauthenticateBody,
  reauthenticateBodySchema,
  type ResetPasswordBody,
  resetPasswordBodySchema,
  type SignInBody,
  signInBodySchema,
  type SignUpBody,
  signUpBodySchema,
} from '@app/shared';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { Public, Session, SessionOnly } from '../access/decorators.js';
import type { CurrentSession } from '../access/principal.js';
import { visitorOf } from '../common/visitor.js';
import { ZodPipe } from '../common/zod.pipe.js';
import { AuthService } from './auth.service.js';
import { ProvidersService } from './providers.service.js';
import { safeReturnTo } from './return-to.js';
import { SecurityEvents } from './security-events.service.js';
import { SessionsService } from './sessions.service.js';

const purposeSchema = z.enum(['sign_in', 'link', 'reauthenticate']).default('sign_in');

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly providers: ProvidersService,
    private readonly sessions: SessionsService,
    private readonly events: SecurityEvents,
  ) {}

  @Public()
  @Get('options')
  options(): AuthOptions {
    return this.providers.options();
  }

  @Public()
  @HttpCode(200)
  @Post('sign-up')
  signUp(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Body(new ZodPipe(signUpBodySchema)) body: SignUpBody,
  ): Promise<AuthStep> {
    return this.auth.signUp(request, response, body);
  }

  @Public()
  @HttpCode(200)
  @Post('sign-up/confirm')
  confirmSignUp(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Body(new ZodPipe(confirmCodeBodySchema)) body: ConfirmCodeBody,
  ): Promise<AuthStep> {
    return this.auth.confirmSignUp(request, response, body.code);
  }

  @Public()
  @HttpCode(200)
  @Post('sign-in')
  signIn(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Body(new ZodPipe(signInBodySchema)) body: SignInBody,
  ): Promise<AuthStep> {
    return this.auth.signIn(request, response, body);
  }

  @Public()
  @HttpCode(200)
  @Post('mfa')
  secondFactor(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Body(new ZodPipe(mfaBodySchema)) body: MfaBody,
  ): Promise<AuthStep> {
    return this.auth.confirmSecondFactor(request, response, body.code);
  }

  @Public()
  @HttpCode(200)
  @Post('resend')
  resend(@Req() request: Request): Promise<AuthStep> {
    return this.auth.resend(request);
  }

  @Public()
  @HttpCode(200)
  @Post('password/forgot')
  forgotPassword(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Body(new ZodPipe(forgotPasswordBodySchema)) body: ForgotPasswordBody,
  ): Promise<AuthStep> {
    return this.auth.forgotPassword(request, response, body.email);
  }

  @Public()
  @HttpCode(200)
  @Post('password/reset')
  resetPassword(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Body(new ZodPipe(resetPasswordBodySchema)) body: ResetPasswordBody,
  ): Promise<AuthStep> {
    return this.auth.resetPassword(request, response, body);
  }

  @Public()
  @Get('provider/:id/start')
  async startProvider(
    @Req() request: Request,
    @Res() response: Response,
    @Param('id') id: string,
    @Query('purpose', new ZodPipe(purposeSchema)) purpose: z.output<typeof purposeSchema>,
    @Query('returnTo') returnTo: unknown,
  ): Promise<void> {
    response.redirect(
      303,
      await this.providers.start(request, response, id, purpose, safeReturnTo(returnTo)),
    );
  }

  @Public()
  @Get('provider/:id/callback')
  async finishProvider(
    @Req() request: Request,
    @Res() response: Response,
    @Param('id') id: string,
  ): Promise<void> {
    response.redirect(303, await this.providers.finish(request, response, id));
  }

  @SessionOnly()
  @HttpCode(204)
  @Post('reauthenticate')
  async reauthenticate(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Session() session: CurrentSession,
    @Body(new ZodPipe(reauthenticateBodySchema)) body: ReauthenticateBody,
  ): Promise<void> {
    await this.auth.reauthenticate(request, response, session, body);
  }

  /** Public: signing out works even when the session already ended. */
  @Public()
  @HttpCode(204)
  @Post('sign-out')
  async signOut(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const session = await this.sessions.find(request);
    await this.sessions.signOut(request, response);
    if (session) await this.events.record('signed_out', session.userId, visitorOf(request));
  }
}
