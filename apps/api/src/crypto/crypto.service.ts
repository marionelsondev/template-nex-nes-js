import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  hkdfSync,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/config.module.js';

/** 256 random bits: tokens of sessions, flows, invitations and OAuth. */
export const randomToken = (): string => randomBytes(32).toString('base64url');

/** Enough for a random token of 256 bits: there is nothing to guess, so it needs no slow hash. */
export const sha256 = (value: string): string =>
  createHash('sha256').update(value).digest('base64url');

/** Compares in constant time, whatever the size of the texts. */
export function safeEqual(left: string, right: string): boolean {
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(left), digest(right));
}

type MacPurpose = 'password' | 'email-code' | 'recovery-code' | 'rate-limit';

@Injectable()
export class CryptoService {
  private readonly pepper: Buffer;
  /** Newest first: it encrypts; every one decrypts. */
  private readonly keys: { id: string; key: Buffer }[];

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    this.pepper = config.AUTH_PEPPER;
    this.keys = config.AUTH_ENCRYPTION_KEYS.map((key) => ({
      id: createHash('sha256').update('key-id').update(key).digest('hex').slice(0, 8),
      key: this.derive(key, 'encryption'),
    }));
  }

  private derive(key: Buffer, purpose: string): Buffer {
    return Buffer.from(hkdfSync('sha256', key, Buffer.alloc(0), `app/v1/${purpose}`, 32));
  }

  /** HMAC with a key of its own for each purpose: a copy of the database alone tests no guess. */
  mac(purpose: MacPurpose, value: string): Buffer {
    return createHmac('sha256', this.derive(this.pepper, purpose)).update(value).digest();
  }

  /** AES-256-GCM. `owner` is authenticated too: a value copied to the row of another does not open. */
  encrypt(value: string, owner: string): string {
    const [{ id, key }] = this.keys as [(typeof this.keys)[0]];
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    cipher.setAAD(Buffer.from(owner));
    const content = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    return [
      'v1',
      id,
      iv.toString('base64url'),
      Buffer.concat([content, cipher.getAuthTag()]).toString('base64url'),
    ].join('.');
  }

  decrypt(sealed: string, owner: string): string {
    const [version, id, iv = '', body = ''] = sealed.split('.');
    const key = this.keys.find((candidate) => candidate.id === id)?.key;
    if (version !== 'v1' || !key) throw new Error('Encrypted with a key that is not configured');
    const bytes = Buffer.from(body, 'base64url');
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64url'), {
      authTagLength: 16,
    });
    decipher.setAAD(Buffer.from(owner));
    decipher.setAuthTag(bytes.subarray(-16));
    return Buffer.concat([decipher.update(bytes.subarray(0, -16)), decipher.final()]).toString();
  }

  /** False for what an old key encrypted: whoever reads it takes the chance to write it again. */
  isCurrent(sealed: string): boolean {
    return sealed.split('.')[1] === this.keys[0]?.id;
  }

  emailCode(): string {
    return String(randomInt(1_000_000)).padStart(6, '0');
  }

  /** The flow is part of the hash: equal codes of two people do not look equal in the database. */
  emailCodeHash(flowId: string, code: string): string {
    return this.mac('email-code', `${flowId}:${code}`).toString('base64url');
  }

  /** Accepts the code typed with or without the dash, in any case. */
  recoveryCodeHash(userId: string, code: string): string {
    const typed = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
    return this.mac('recovery-code', `${userId}:${typed}`).toString('base64url');
  }
}
