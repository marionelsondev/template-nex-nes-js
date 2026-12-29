import { argon2, createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { ApiError } from '../common/api-error.js';
import { APP_CONFIG, type AppConfig } from '../config/config.module.js';
import { CryptoService } from './crypto.service.js';

const derive = promisify(argon2);

interface Cost {
  memory: number;
  passes: number;
  parallelism: number;
}
/** Above the minimum of OWASP (19 MiB, 2 passes). Raising it upgrades each hash at the next sign-in. */
const COST: Cost = { memory: 64 * 1024, passes: 3, parallelism: 1 };

/** Each hash uses 64 MiB: without a limit, a burst of sign-ins would take the memory of the server. */
const AT_ONCE = 4;
const WAITING = 64;

const PHC = /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/;
const b64 = (bytes: Buffer) => bytes.toString('base64').replace(/=+$/, '');

@Injectable()
export class PasswordsService implements OnModuleInit {
  private readonly logger = new Logger(PasswordsService.name);
  private running = 0;
  private readonly queue: (() => void)[] = [];
  private decoy = '';

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly crypto: CryptoService,
  ) {}

  async onModuleInit(): Promise<void> {
    this.decoy = await this.hash(randomBytes(16).toString('hex'));
  }

  private async limited<T>(work: () => Promise<T>): Promise<T> {
    if (this.running >= AT_ONCE) {
      if (this.queue.length >= WAITING) throw new ApiError('too_many_requests', { retryAfter: 5 });
      // Who leaves gives the place directly to who waits, so `running` does not change.
      await new Promise<void>((resolve) => this.queue.push(resolve));
    } else this.running += 1;
    try {
      return await work();
    } finally {
      const next = this.queue.shift();
      if (next) next();
      else this.running -= 1;
    }
  }

  private derive(password: string, nonce: Buffer, cost: Cost, tagLength: number): Promise<Buffer> {
    const message = this.crypto.mac('password', password);
    return this.limited(() => derive('argon2id', { ...cost, message, nonce, tagLength }));
  }

  async hash(password: string): Promise<string> {
    const nonce = randomBytes(16);
    const tag = await this.derive(password, nonce, COST, 32);
    return `$argon2id$v=19$m=${COST.memory},t=${COST.passes},p=${COST.parallelism}$${b64(nonce)}$${b64(tag)}`;
  }

  /**
   * Without a hash (unknown e-mail, account without password) it does the same work against a decoy, so
   * the time of the answer does not tell which e-mails have an account.
   */
  async verify(
    password: string,
    hash: string | null | undefined,
  ): Promise<{ ok: boolean; outdated: boolean }> {
    const [, m, t, p, nonce, tag] = PHC.exec(hash ?? this.decoy) ?? [];
    if (!nonce || !tag) throw new Error('Password hash in an unknown format');
    const cost: Cost = { memory: Number(m), passes: Number(t), parallelism: Number(p) };
    const expected = Buffer.from(tag, 'base64');
    const found = await this.derive(password, Buffer.from(nonce, 'base64'), cost, expected.length);
    const ok = timingSafeEqual(found, expected) && Boolean(hash);
    const outdated =
      cost.memory !== COST.memory ||
      cost.passes !== COST.passes ||
      cost.parallelism !== COST.parallelism;
    return { ok, outdated: ok && outdated };
  }

  /**
   * Have I Been Pwned with k-anonymity: only 5 characters of the SHA-1 leave the server. If the service
   * does not answer, the password is accepted: an outage there must not stop sign-ups here.
   */
  async refuseBreached(password: string): Promise<void> {
    if (!this.config.AUTH_BREACHED_PASSWORDS) return;
    const digest = createHash('sha1').update(password).digest('hex').toUpperCase();
    let list: string;
    try {
      const response = await fetch(`https://api.pwnedpasswords.com/range/${digest.slice(0, 5)}`, {
        headers: { 'Add-Padding': 'true' },
        redirect: 'error',
        signal: AbortSignal.timeout(2500),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      list = await response.text();
    } catch (error) {
      this.logger.warn(
        `Breached password check skipped: ${error instanceof Error ? error.message : '?'}`,
      );
      return;
    }
    const found = list.split('\n').find((line) => line.startsWith(digest.slice(5)));
    if (found && Number(found.split(':')[1]) > 0)
      throw new ApiError('password_breached', {
        fieldMessages: { password: new ApiError('password_breached').message },
      });
  }
}
