import { Injectable } from '@nestjs/common';
import type { SecurityView } from '@app/shared';
import type { Response } from 'express';
import type { CurrentSession } from '../access/principal.js';
import { RateLimitService } from '../auth/rate-limit.service.js';
import { SecondFactorService } from '../auth/second-factor.service.js';
import { SecurityEvents } from '../auth/security-events.service.js';
import { SessionsService } from '../auth/sessions.service.js';
import { lockPerson } from '../auth/turn.js';
import { ApiError } from '../common/api-error.js';
import type { Visitor } from '../common/visitor.js';
import { PasswordsService } from '../crypto/passwords.service.js';
import { AuthDatabase } from '../database/auth-database.js';

@Injectable()
export class AccountService {
  constructor(
    private readonly db: AuthDatabase,
    private readonly passwords: PasswordsService,
    private readonly sessions: SessionsService,
    private readonly secondFactor: SecondFactorService,
    private readonly limits: RateLimitService,
    private readonly events: SecurityEvents,
  ) {}

  async rename(userId: string, name: string): Promise<void> {
    await this.db.client.user.update({ where: { id: userId }, data: { name } });
  }

  async security(userId: string): Promise<SecurityView> {
    const [password, identities, mfa] = await Promise.all([
      this.db.client.passwordCredential.findUnique({ where: { userId } }),
      this.db.client.externalIdentity.findMany({
        where: { userId },
        orderBy: { createdAt: 'asc' },
      }),
      this.secondFactor.status(userId),
    ]);
    return {
      hasPassword: Boolean(password),
      mfa,
      identities: identities.map(({ id, provider, email, createdAt }) => ({
        id,
        provider,
        email,
        createdAt: createdAt.toISOString(),
      })),
    };
  }

  /** Also creates the first password of who only entered with a provider. */
  async changePassword(
    response: Response,
    session: CurrentSession,
    password: string,
    visitor: Visitor,
  ): Promise<void> {
    const { userId } = session;
    await this.limits.hit('password-change:user', userId);
    await this.passwords.refuseBreached(password);
    const data = { hash: await this.passwords.hash(password), changedAt: new Date() };
    await this.db.client.$transaction(async (tx) => {
      await lockPerson(tx, userId);
      await tx.passwordCredential.upsert({
        where: { userId },
        create: { userId, ...data },
        update: data,
      });
      await this.sessions.revokeAll(userId, session.id, tx);
      // A sign-in half way was started with the old password.
      await tx.authFlow.updateMany({
        where: { userId, consumedAt: null },
        data: { consumedAt: new Date() },
      });
      // Before the applications: a consent of this same session, half way, ends or is seen below.
      await this.sessions.renew(response, session, {}, tx);
      await tx.oAuthGrant.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date(), revokedReason: 'password_changed' },
      });
    });
    await this.events.record('password_changed', userId, visitor);
  }

  /** The other sessions never proved the second step, so they end. */
  async confirmTotp(
    response: Response,
    session: CurrentSession,
    code: string,
    visitor: Visitor,
  ): Promise<string[]> {
    const { id, userId } = session;
    return this.secondFactor.confirm(userId, code, visitor, async (tx) => {
      await this.sessions.revokeAll(userId, id, tx);
      await this.sessions.renew(response, session, { provedBy: 'otp' }, tx);
    });
  }

  /** The session goes back to one step, so a tenant that asks for two stops accepting it. */
  async disableTotp(response: Response, session: CurrentSession, visitor: Visitor): Promise<void> {
    const { id, userId } = session;
    await this.secondFactor.disable(userId, visitor, async (tx) => {
      await this.sessions.revokeAll(userId, id, tx);
      await this.sessions.renew(response, session, { withoutSecondFactor: true }, tx);
      // The same for the applications: a tenant that asks for two steps stops accepting them.
      await tx.oAuthGrant.updateMany({ where: { userId }, data: { secondFactor: false } });
    });
  }

  async unlink(userId: string, id: string, visitor: Visitor): Promise<void> {
    await this.db.client.$transaction(async (tx) => {
      // One at a time for this person, or two removals together would leave no way in.
      await lockPerson(tx, userId);
      const user = await tx.user.findUniqueOrThrow({
        where: { id: userId },
        include: { password: true, identities: true },
      });
      const identity = user.identities.find((one) => one.id === id);
      if (!identity) throw new ApiError('not_found');
      if (!user.password && user.identities.length === 1)
        throw new ApiError('conflict', {
          message: 'Crie uma senha antes: esta é a sua única forma de entrar.',
        });
      await tx.externalIdentity.delete({ where: { id } });
    });
    await this.events.record('identity_unlinked', userId, visitor);
  }
}
