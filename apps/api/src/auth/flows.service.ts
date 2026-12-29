import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { Request, Response } from 'express';
import { ApiError } from '../common/api-error.js';
import { CryptoService, randomToken, safeEqual, sha256 } from '../crypto/crypto.service.js';
import { AuthDatabase } from '../database/auth-database.js';
import type { AuthTx } from '../database/clients.js';
import { type CookieKind, Cookies } from './cookies.js';

const TTL = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;
export const RESEND_AFTER_SECONDS = 60;

/** What each half-way step keeps until the next one. Encrypted in the database. */
export interface FlowPayloads {
  sign_up: { name: string; email: string; passwordHash: string; taken: boolean };
  mfa: { methods: ('pwd' | 'fed')[] };
  reset: { email: string };
  provider: {
    provider: string;
    purpose: 'sign_in' | 'link' | 'reauthenticate';
    returnTo: string;
    verifier: string;
    state: string;
    nonce: string;
    sessionId: string | null;
  };
}
export type FlowKind = keyof FlowPayloads;

export interface Flow<K extends FlowKind> {
  id: string;
  kind: K;
  userId: string | null;
  payload: FlowPayloads[K];
  codeSentAt: Date | null;
}

const cookieOf = (kind: FlowKind): CookieKind => (kind === 'provider' ? 'provider' : 'flow');

/**
 * A code or an address alone is never enough: the next step only works in the browser that did the
 * first one, which holds the secret of the flow in an HttpOnly cookie.
 */
@Injectable()
export class FlowsService {
  constructor(
    private readonly db: AuthDatabase,
    private readonly crypto: CryptoService,
    private readonly cookies: Cookies,
  ) {}

  async start<K extends FlowKind>(
    response: Response,
    kind: K,
    payload: FlowPayloads[K],
    options: { userId?: string; code?: string } = {},
    tx: AuthTx = this.db.client,
  ): Promise<void> {
    const id = randomUUID();
    const secret = randomToken();
    const expiresAt = new Date(Date.now() + TTL);
    await tx.authFlow.create({
      data: {
        id,
        kind,
        secretHash: sha256(secret),
        userId: options.userId,
        payload: this.crypto.encrypt(JSON.stringify(payload), `flow:${id}`),
        ...(options.code && {
          codeHash: this.crypto.emailCodeHash(id, options.code),
          codeSentAt: new Date(),
        }),
        expiresAt,
      },
    });
    this.cookies.write(response, cookieOf(kind), secret, expiresAt);
  }

  async find<K extends FlowKind>(request: Request, ...kinds: K[]): Promise<Flow<K>> {
    const secret = this.cookies.read(request, cookieOf(kinds[0] ?? 'mfa'));
    const flow =
      secret &&
      (await this.db.client.authFlow.findFirst({
        where: {
          secretHash: sha256(secret),
          kind: { in: kinds },
          consumedAt: null,
          expiresAt: { gt: new Date() },
          attempts: { lt: MAX_ATTEMPTS },
        },
      }));
    if (!flow) throw new ApiError('flow_expired');
    return {
      id: flow.id,
      kind: flow.kind as K,
      userId: flow.userId,
      codeSentAt: flow.codeSentAt,
      payload: JSON.parse(this.crypto.decrypt(flow.payload, `flow:${flow.id}`)) as FlowPayloads[K],
    };
  }

  /** Counts the attempt first, in one command: parallel guesses do not get more than five. */
  async attempt(id: string): Promise<{ codeHash: string | null }> {
    const [flow] = await this.db.client.authFlow.updateManyAndReturn({
      where: {
        id,
        consumedAt: null,
        expiresAt: { gt: new Date() },
        attempts: { lt: MAX_ATTEMPTS },
      },
      data: { attempts: { increment: 1 } },
      select: { codeHash: true },
    });
    if (!flow) throw new ApiError('flow_expired');
    return flow;
  }

  async checkCode(id: string, code: string): Promise<void> {
    const { codeHash } = await this.attempt(id);
    if (!codeHash || !safeEqual(codeHash, this.crypto.emailCodeHash(id, code)))
      throw new ApiError('invalid_code');
  }

  /** A flow ends once: of two requests at the same time, only one passes. */
  async consume(
    response: Response,
    flow: { id: string; kind: FlowKind },
    tx: AuthTx = this.db.client,
  ): Promise<void> {
    const { count } = await tx.authFlow.updateMany({
      where: { id: flow.id, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    if (count !== 1) throw new ApiError('flow_expired');
    this.cookies.clear(response, cookieOf(flow.kind));
  }

  /** A new code replaces the one before. The attempts already used keep counting. */
  async replaceCode(flow: { id: string }, code: string): Promise<void> {
    const limit = new Date(Date.now() - (RESEND_AFTER_SECONDS - 2) * 1000);
    const { count } = await this.db.client.authFlow.updateMany({
      where: { id: flow.id, consumedAt: null, codeSentAt: { lt: limit } },
      data: { codeHash: this.crypto.emailCodeHash(flow.id, code), codeSentAt: new Date() },
    });
    if (count !== 1) throw new ApiError('too_many_requests', { retryAfter: RESEND_AFTER_SECONDS });
  }
}
