import { Inject, Injectable } from '@nestjs/common';
import type {
  AuthStep,
  ReauthenticateBody,
  ResetPasswordBody,
  SignInBody,
  SignUpBody,
} from '@app/shared';
import type { Request, Response } from 'express';
import type { CurrentSession } from '../access/principal.js';
import { ApiError } from '../common/api-error.js';
import { networkOf, visitorOf } from '../common/visitor.js';
import { APP_CONFIG, type AppConfig } from '../config/config.module.js';
import { CryptoService } from '../crypto/crypto.service.js';
import { PasswordsService } from '../crypto/passwords.service.js';
import { AuthDatabase } from '../database/auth-database.js';
import { EmailService } from '../email/email.service.js';
import { messages } from '../email/messages.js';
import { Prisma } from '../generated/prisma/client.js';
import { FlowsService, RESEND_AFTER_SECONDS } from './flows.service.js';
import { RateLimitService } from './rate-limit.service.js';
import { SecondFactorService } from './second-factor.service.js';
import { SecurityEvents } from './security-events.service.js';
import { type AuthMethod, SessionsService } from './sessions.service.js';
import { lockPerson } from './turn.js';

/** What was proved first. `enter` checks that it still holds. */
type FirstProof =
  { method: 'pwd'; changedAt: Date } | { method: 'fed'; issuer: string; subject: string };

const sent = (next: 'confirm_email' | 'reset_code'): AuthStep => ({
  next,
  resendAfter: RESEND_AFTER_SECONDS,
});

/** Who tries this e-mail from this place. */
const pairOf = (email: string, ip: string): string => `${email}|${networkOf(ip)}`;

/**
 * Sign-up, sign-in and password reset. The answers never say whether an e-mail has an account: that
 * is only told to who reads its inbox.
 */
@Injectable()
export class AuthService {
  constructor(
    private readonly db: AuthDatabase,
    private readonly crypto: CryptoService,
    private readonly passwords: PasswordsService,
    private readonly flows: FlowsService,
    private readonly sessions: SessionsService,
    private readonly secondFactor: SecondFactorService,
    private readonly limits: RateLimitService,
    private readonly events: SecurityEvents,
    private readonly email: EmailService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  private async limitMail(request: Request, email: string): Promise<void> {
    await this.limits.hitIp('mail:ip', visitorOf(request).ip);
    await this.limits.hit('mail:email', email);
  }

  /** The account is created only after the code: nobody reserves the e-mail of somebody else. */
  async signUp(request: Request, response: Response, body: SignUpBody): Promise<AuthStep> {
    await this.limits.hitIp('sign-up:ip', visitorOf(request).ip);
    await this.limitMail(request, body.email);
    await this.passwords.refuseBreached(body.password);
    // Before knowing whether the account exists, so both cases take the same time.
    const passwordHash = await this.passwords.hash(body.password);
    const { email, name } = body;
    const taken = Boolean(await this.db.client.user.findUnique({ where: { email } }));
    const code = this.crypto.emailCode();
    await this.flows.start(response, 'sign_up', { name, email, passwordHash, taken }, { code });
    this.sendSignUpCode(email, code, taken);
    return sent('confirm_email');
  }

  private sendSignUpCode(email: string, code: string, taken: boolean): void {
    this.email.send(
      email,
      taken ? messages.accountExists(`${this.config.WEB_URL}/login`) : messages.confirmEmail(code),
    );
  }

  async confirmSignUp(request: Request, response: Response, code: string): Promise<AuthStep> {
    await this.limits.hitIp('code:ip', visitorOf(request).ip);
    const flow = await this.flows.find(request, 'sign_up');
    await this.flows.checkCode(flow.id, code);
    // The code of a taken e-mail was never sent, so arriving here with it is a guess.
    if (flow.payload.taken) throw new ApiError('invalid_code');
    await this.flows.consume(response, flow);
    const { name, email, passwordHash } = flow.payload;
    let user: { id: string };
    try {
      user = await this.db.client.user.create({
        data: { name, email, password: { create: { hash: passwordHash } } },
      });
    } catch (error) {
      // Created by another way in these minutes.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
        throw new ApiError('flow_expired');
      throw error;
    }
    await this.events.record('account_created', user.id, visitorOf(request));
    await this.sessions.create(request, response, user.id, ['pwd', 'email']);
    return { next: 'signed_in' };
  }

  async signIn(request: Request, response: Response, body: SignInBody): Promise<AuthStep> {
    const visitor = visitorOf(request);
    const pair = pairOf(body.email, visitor.ip);
    await this.limits.hitIp('sign-in:ip', visitor.ip);
    await this.limits.hit('sign-in:email+ip', pair);
    await this.limits.hit('sign-in:email', body.email);

    const user = await this.db.client.user.findUnique({
      where: { email: body.email },
      include: { password: true },
    });
    const { ok, outdated } = await this.passwords.verify(body.password, user?.password?.hash);
    if (!user?.password || !ok || user.disabledAt) {
      if (user) await this.events.record('sign_in_failed', user.id, visitor);
      throw new ApiError('invalid_credentials');
    }
    if (outdated) await this.upgradeHash(user.id, user.password.hash, body.password);
    await this.limits.forget('sign-in:email+ip', pair);
    await this.limits.forget('sign-in:email', body.email);
    const { changedAt } = user.password;
    return this.enter(request, response, user.id, { method: 'pwd', changedAt });
  }

  private async upgradeHash(userId: string, previous: string, password: string): Promise<void> {
    const hash = await this.passwords.hash(password);
    // Not over a password changed in the meantime.
    await this.db.client.passwordCredential.updateMany({
      where: { userId, hash: previous },
      data: { hash },
    });
  }

  /** After the first proof, by password or by provider: a session, or the second step. */
  async enter(
    request: Request,
    response: Response,
    userId: string,
    proof: FirstProof,
  ): Promise<AuthStep> {
    const { method } = proof;
    const next = await this.db.client.$transaction(async (tx) => {
      await lockPerson(tx, userId);
      const user = await tx.user.findUnique({
        where: { id: userId },
        include: { password: true, totp: true, identities: true },
      });
      const holds =
        proof.method === 'pwd'
          ? user?.password?.changedAt.getTime() === proof.changedAt.getTime()
          : user?.identities.some(
              ({ issuer, subject }) => issuer === proof.issuer && subject === proof.subject,
            );
      if (!user || user.disabledAt || !holds) throw new ApiError('invalid_credentials');
      if (user.totp?.confirmedAt) {
        await this.flows.start(response, 'mfa', { methods: [method] }, { userId }, tx);
        return 'mfa';
      }
      await this.sessions.create(request, response, userId, [method], tx);
      return 'signed_in';
    });
    if (next === 'signed_in') await this.recordSignIn(request, userId, [method]);
    return { next };
  }

  private recordSignIn(request: Request, userId: string, methods: AuthMethod[]): Promise<void> {
    return this.events.record('signed_in', userId, visitorOf(request), {
      methods: methods.join('+'),
    });
  }

  async confirmSecondFactor(request: Request, response: Response, code: string): Promise<AuthStep> {
    const visitor = visitorOf(request);
    await this.limits.hitIp('code:ip', visitor.ip);
    const flow = await this.flows.find(request, 'mfa');
    if (!flow.userId) throw new ApiError('flow_expired');
    await this.flows.attempt(flow.id);
    const method = await this.secondFactor.verify(flow.userId, code, visitor);
    const { userId } = flow;
    const methods: AuthMethod[] = [...flow.payload.methods, method];
    await this.db.client.$transaction(async (tx) => {
      await lockPerson(tx, userId);
      const user = await tx.user.findUnique({ where: { id: userId } });
      if (!user || user.disabledAt) throw new ApiError('flow_expired');
      // A new password, or turning the second factor off, consumes it first.
      await this.flows.consume(response, flow, tx);
      await this.sessions.create(request, response, userId, methods, tx);
    });
    await this.recordSignIn(request, userId, methods);
    return { next: 'signed_in' };
  }

  async forgotPassword(request: Request, response: Response, email: string): Promise<AuthStep> {
    await this.limitMail(request, email);
    const user = await this.db.client.user.findUnique({ where: { email } });
    const known = user && !user.disabledAt;
    const code = this.crypto.emailCode();
    await this.flows.start(
      response,
      'reset',
      { email },
      { code, ...(known && { userId: user.id }) },
    );
    if (known) this.email.send(email, messages.resetPassword(code));
    return sent('reset_code');
  }

  /**
   * Whoever had the account loses it: every session, application and external account goes out. The
   * person has just proved the inbox and has a password now, so nobody is left without a way in.
   */
  async resetPassword(
    request: Request,
    response: Response,
    body: ResetPasswordBody,
  ): Promise<AuthStep> {
    await this.limits.hitIp('code:ip', visitorOf(request).ip);
    const flow = await this.flows.find(request, 'reset');
    await this.passwords.refuseBreached(body.password);
    await this.flows.checkCode(flow.id, body.code);
    const { userId } = flow;
    if (!userId) throw new ApiError('invalid_code');
    const hash = await this.passwords.hash(body.password);
    await this.db.client.$transaction(async (tx) => {
      await lockPerson(tx, userId);
      await this.flows.consume(response, flow, tx);
      const data = { hash, changedAt: new Date() };
      await tx.passwordCredential.upsert({
        where: { userId },
        create: { userId, ...data },
        update: data,
      });
      await tx.externalIdentity.deleteMany({ where: { userId } });
      await this.sessions.revokeAll(userId, undefined, tx);
      await tx.oAuthGrant.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date(), revokedReason: 'password_reset' },
      });
      // Other resets and half-way sign-ins started with the password that no longer exists.
      await tx.authFlow.updateMany({
        where: { userId, consumedAt: null },
        data: { consumedAt: new Date() },
      });
    });
    // Who forgot the password has usually used up the attempts from here.
    const visitor = visitorOf(request);
    await this.limits.forget('sign-in:email', flow.payload.email);
    await this.limits.forget('sign-in:email+ip', pairOf(flow.payload.email, visitor.ip));
    await this.events.record('password_reset', userId, visitor);
    return { next: 'sign_in' };
  }

  async resend(request: Request): Promise<AuthStep> {
    const flow = await this.flows.find(request, 'sign_up', 'reset');
    const { email } = flow.payload;
    await this.limitMail(request, email);
    const code = this.crypto.emailCode();
    await this.flows.replaceCode(flow, code);
    if ('taken' in flow.payload) {
      this.sendSignUpCode(email, code, flow.payload.taken);
      return sent('confirm_email');
    }
    if (flow.userId) this.email.send(email, messages.resetPassword(code));
    return sent('reset_code');
  }

  /**
   * Asks for the strongest proof the account has: the password, or the authenticator when there is no
   * password. Only an account with neither proves it through its provider (providers.service.ts).
   */
  async reauthenticate(
    request: Request,
    response: Response,
    session: CurrentSession,
    body: ReauthenticateBody,
  ): Promise<void> {
    const { userId } = session;
    const visitor = visitorOf(request);
    await this.limits.hit('reauthenticate:user', userId);
    const credential = await this.db.client.passwordCredential.findUnique({ where: { userId } });
    let provedBy: AuthMethod;
    if ('password' in body) {
      const { ok } = await this.passwords.verify(body.password, credential?.hash);
      if (!ok) {
        await this.events.record('sign_in_failed', userId, visitor);
        throw new ApiError('invalid_credentials', { message: 'Senha incorreta.' });
      }
      provedBy = 'pwd';
    } else {
      if (credential) throw new ApiError('invalid_credentials', { message: 'Informe a senha.' });
      provedBy = await this.secondFactor.verify(userId, body.code, visitor);
    }
    await this.sessions.renew(response, session, { provedBy });
    await this.events.record('reauthenticated', userId, visitor);
  }
}
