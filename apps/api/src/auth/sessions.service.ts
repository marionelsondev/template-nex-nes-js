import { Injectable } from '@nestjs/common';
import type { SessionView } from '@app/shared';
import type { Request, Response } from 'express';
import { type CurrentSession, SECOND_FACTORS } from '../access/principal.js';
import { ApiError } from '../common/api-error.js';
import { deviceOf, visitorOf } from '../common/visitor.js';
import { randomToken, sha256 } from '../crypto/crypto.service.js';
import type { AuthTx } from '../database/clients.js';
import { AuthDatabase } from '../database/auth-database.js';
import { Cookies } from './cookies.js';

const DAY = 24 * 60 * 60 * 1000;
/** Ends after this without use. */
const IDLE = 7 * DAY;
/** Ends here even in use: a stolen session does not live forever. */
const ABSOLUTE = 30 * DAY;
const TOUCH_EVERY = 5 * 60 * 1000;
/** For how long a proof of identity is recent enough for sensitive actions. */
const STEP_UP = 10 * 60 * 1000;

export type AuthMethod = 'pwd' | 'email' | 'fed' | 'otp' | 'recovery';

export const isRecent = (session: CurrentSession): boolean =>
  Date.now() - session.authenticatedAt.getTime() < STEP_UP;

/**
 * Sessions live in the database, so ending one works at once. The cookie has 256 random bits, and the
 * database only their SHA-256: who reads the table cannot enter as anybody.
 */
@Injectable()
export class SessionsService {
  constructor(
    private readonly db: AuthDatabase,
    private readonly cookies: Cookies,
  ) {}

  private alive() {
    const now = Date.now();
    return {
      revokedAt: null,
      expiresAt: { gt: new Date(now) },
      lastSeenAt: { gt: new Date(now - IDLE) },
      user: { disabledAt: null },
    };
  }

  /** Always a new token, never one that existed before the sign-in (session fixation). */
  async create(
    request: Request,
    response: Response,
    userId: string,
    methods: AuthMethod[],
    tx: AuthTx = this.db.client,
  ): Promise<void> {
    await this.end(request, tx);
    const token = randomToken();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + ABSOLUTE);
    const { ip, userAgent } = visitorOf(request);
    await tx.session.create({
      data: {
        tokenHash: sha256(token),
        userId,
        methods,
        authenticatedAt: now,
        expiresAt,
        ip,
        userAgent,
      },
    });
    this.cookies.write(response, 'session', token, expiresAt);
  }

  async find(request: Request): Promise<CurrentSession | null> {
    const token = this.cookies.read(request, 'session');
    if (!token) return null;
    const session = await this.db.client.session.findFirst({
      where: { tokenHash: sha256(token), ...this.alive() },
    });
    if (session && Date.now() - session.lastSeenAt.getTime() > TOUCH_EVERY)
      await this.db.client.session.updateMany({
        where: { id: session.id, revokedAt: null },
        data: { lastSeenAt: new Date(), ip: visitorOf(request).ip },
      });
    return session;
  }

  /**
   * Changes what the session may do, and with it the token: the one before stops working. It has to be
   * the session as the guard read it: a slow request must not bring back what another one took out.
   */
  async renew(
    response: Response,
    session: CurrentSession,
    change: { activeTenantId?: string; provedBy?: AuthMethod; withoutSecondFactor?: true },
    tx: AuthTx = this.db.client,
  ): Promise<void> {
    const token = randomToken();
    const [renewed] = await tx.session.updateManyAndReturn({
      where: { id: session.id, tokenHash: session.tokenHash, revokedAt: null },
      data: {
        tokenHash: sha256(token),
        ...(change.activeTenantId && { activeTenantId: change.activeTenantId }),
        ...(change.provedBy && {
          authenticatedAt: new Date(),
          methods: [...new Set([...session.methods, change.provedBy])],
        }),
        ...(change.withoutSecondFactor && {
          methods: session.methods.filter((method) => !SECOND_FACTORS.has(method)),
        }),
      },
      select: { expiresAt: true },
    });
    if (!renewed) throw new ApiError('unauthenticated');
    this.cookies.write(response, 'session', token, renewed.expiresAt);
  }

  /**
   * Keeps the session as the guard read it until the transaction ends. Whoever ends or renews it at
   * the same time either waits for what is done here, or came first and this is refused.
   */
  async hold({ id, tokenHash }: CurrentSession, tx: AuthTx): Promise<void> {
    const found = await tx.$queryRaw<unknown[]>`
      SELECT id FROM sessions
       WHERE id = ${id}::uuid AND token_hash = ${tokenHash} AND revoked_at IS NULL FOR UPDATE`;
    if (!found.length) throw new ApiError('unauthenticated');
  }

  private async end(request: Request, tx: AuthTx = this.db.client): Promise<void> {
    const token = this.cookies.read(request, 'session');
    if (token)
      await tx.session.updateMany({
        where: { tokenHash: sha256(token), revokedAt: null },
        data: { revokedAt: new Date() },
      });
  }

  async signOut(request: Request, response: Response): Promise<void> {
    await this.end(request);
    for (const kind of ['session', 'flow', 'provider'] as const) this.cookies.clear(response, kind);
  }

  async revoke(userId: string, id: string): Promise<boolean> {
    const { count } = await this.db.client.session.updateMany({
      where: { id, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return count === 1;
  }

  /** Every session of the person, except one when `keep` is given. */
  async revokeAll(userId: string, keep?: string, tx: AuthTx = this.db.client): Promise<void> {
    await tx.session.updateMany({
      where: { userId, revokedAt: null, ...(keep && { id: { not: keep } }) },
      data: { revokedAt: new Date() },
    });
  }

  async list(current: CurrentSession): Promise<SessionView[]> {
    const sessions = await this.db.client.session.findMany({
      where: { userId: current.userId, ...this.alive() },
      orderBy: { lastSeenAt: 'desc' },
      take: 100,
    });
    return sessions.map((session) => ({
      id: session.id,
      current: session.id === current.id,
      device: deviceOf(session.userAgent),
      ip: session.ip,
      createdAt: session.createdAt.toISOString(),
      lastSeenAt: session.lastSeenAt.toISOString(),
    }));
  }
}
