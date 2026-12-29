import { Injectable } from '@nestjs/common';
import { ApiError } from '../common/api-error.js';
import { networkOf } from '../common/visitor.js';
import { CryptoService } from '../crypto/crypto.service.js';
import { AuthDatabase } from '../database/auth-database.js';

const MINUTE = 60;
const HOUR = 60 * MINUTE;

/** How many times in how many seconds. */
const RULES = {
  'sign-in:ip': [50, 10 * MINUTE],
  'sign-in:email+ip': [8, 15 * MINUTE],
  // Slows down an attack spread over many addresses. Resetting the password by e-mail still works.
  'sign-in:email': [60, HOUR],
  'sign-up:ip': [20, HOUR],
  'mail:email': [5, HOUR],
  'mail:ip': [30, HOUR],
  'code:ip': [40, 10 * MINUTE],
  'second-factor:user': [10, 15 * MINUTE],
  // Both count the successes too: each one is a slow hash, in a queue that everybody shares.
  'reauthenticate:user': [10, 15 * MINUTE],
  'password-change:user': [10, HOUR],
  'provider:ip': [60, 10 * MINUTE],
  'invitation:ip': [40, 10 * MINUTE],
  'invitation:tenant': [60, HOUR],
  'invitation:user': [60, HOUR],
  'invitation:email': [5, HOUR],
  'oauth:ip': [300, MINUTE],
} as const satisfies Record<string, readonly [number, number]>;
export type RateRule = keyof typeof RULES;

/**
 * Counts in Postgres, so restarting or adding servers does not forgive anyone, and always on: there is
 * no environment where it is silently off.
 */
@Injectable()
export class RateLimitService {
  constructor(
    private readonly db: AuthDatabase,
    private readonly crypto: CryptoService,
  ) {}

  private key(rule: RateRule, subject: string): string {
    return `${rule}:${this.crypto.mac('rate-limit', `${rule}:${subject}`).toString('base64url')}`;
  }

  /** Counts one attempt before it happens, so parallel attempts do not go over the limit. */
  async hit(rule: RateRule, subject: string): Promise<void> {
    const [limit, seconds] = RULES[rule];
    const [row] = await this.db.client.$queryRaw<{ count: number; wait: number }[]>`
      INSERT INTO rate_limits AS r (key, count, expires_at)
      VALUES (${this.key(rule, subject)}, 1, now() + make_interval(secs => ${seconds}))
      ON CONFLICT (key) DO UPDATE SET
        count = CASE WHEN r.expires_at <= now() THEN 1 ELSE least(r.count, 1000000) + 1 END,
        expires_at = CASE WHEN r.expires_at <= now() THEN excluded.expires_at ELSE r.expires_at END
      RETURNING count, ceil(extract(epoch FROM expires_at - now()))::int AS wait`;
    if (!row || row.count > limit)
      throw new ApiError('too_many_requests', { retryAfter: Math.max(1, row?.wait ?? seconds) });
  }

  hitIp(rule: Extract<RateRule, `${string}:ip`>, ip: string): Promise<void> {
    return this.hit(rule, networkOf(ip));
  }

  /** After a success, the mistakes before it stop counting. */
  async forget(rule: RateRule, subject: string): Promise<void> {
    await this.db.client.rateLimit.deleteMany({ where: { key: this.key(rule, subject) } });
  }
}
