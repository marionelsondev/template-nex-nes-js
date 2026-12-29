import { Injectable } from '@nestjs/common';
import { brand, type TotpEnrollment } from '@app/shared';
import QRCode from 'qrcode';
import { ApiError } from '../common/api-error.js';
import type { Visitor } from '../common/visitor.js';
import { CryptoService } from '../crypto/crypto.service.js';
import { matchingStep, newRecoveryCode, newTotpSecret } from '../crypto/totp.js';
import { AuthDatabase } from '../database/auth-database.js';
import type { AuthTx } from '../database/clients.js';
import { RateLimitService } from './rate-limit.service.js';
import { SecurityEvents } from './security-events.service.js';
import { lockPerson } from './turn.js';

const RECOVERY_CODES = 10;

@Injectable()
export class SecondFactorService {
  constructor(
    private readonly db: AuthDatabase,
    private readonly crypto: CryptoService,
    private readonly limits: RateLimitService,
    private readonly events: SecurityEvents,
  ) {}

  async status(userId: string) {
    const [totp, recoveryCodesLeft] = await Promise.all([
      this.db.client.totpCredential.findUnique({ where: { userId } }),
      this.db.client.recoveryCode.count({ where: { userId, usedAt: null } }),
    ]);
    const enabled = Boolean(totp?.confirmedAt);
    return { enabled, recoveryCodesLeft: enabled ? recoveryCodesLeft : 0 };
  }

  /** A code of the app or a recovery code. Neither works twice. */
  async verify(userId: string, code: string, visitor: Visitor): Promise<'otp' | 'recovery'> {
    await this.limits.hit('second-factor:user', userId);
    const digits = code.replace(/\s/g, '');
    const method = /^\d{6}$/.test(digits)
      ? (await this.useTotp(userId, digits, true)) && 'otp'
      : (await this.useRecoveryCode(userId, code)) && 'recovery';
    if (!method) {
      await this.events.record('second_factor_failed', userId, visitor);
      throw new ApiError('invalid_code');
    }
    if (method === 'recovery') await this.events.record('recovery_code_used', userId, visitor);
    await this.limits.forget('second-factor:user', userId);
    return method;
  }

  private async useTotp(
    userId: string,
    code: string,
    confirmed: boolean,
    tx: AuthTx = this.db.client,
  ): Promise<boolean> {
    const totp = await tx.totpCredential.findUnique({ where: { userId } });
    if (!totp || Boolean(totp.confirmedAt) !== confirmed) return false;
    const owner = `totp:${userId}`;
    const secret = this.crypto.decrypt(totp.secret, owner);
    const step = matchingStep(secret, code);
    if (step === null) return false;
    // Only a later step enters, in one command: the same code seen by someone else is useless.
    const { count } = await tx.totpCredential.updateMany({
      where: { userId, secret: totp.secret, lastStep: { lt: step } },
      data: {
        lastStep: step,
        ...(!confirmed && { confirmedAt: new Date() }),
        ...(!this.crypto.isCurrent(totp.secret) && { secret: this.crypto.encrypt(secret, owner) }),
      },
    });
    return count === 1;
  }

  private async useRecoveryCode(userId: string, code: string): Promise<boolean> {
    const totp = await this.db.client.totpCredential.findUnique({ where: { userId } });
    if (!totp?.confirmedAt) return false;
    const { count } = await this.db.client.recoveryCode.updateMany({
      where: { userId, codeHash: this.crypto.recoveryCodeHash(userId, code), usedAt: null },
      data: { usedAt: new Date() },
    });
    return count === 1;
  }

  /** The secret only starts to protect the account after `confirm` proves the app has it. */
  async enroll(userId: string, email: string): Promise<TotpEnrollment> {
    if ((await this.status(userId)).enabled) throw new ApiError('mfa_already_enabled');
    const secret = newTotpSecret();
    const sealed = this.crypto.encrypt(secret, `totp:${userId}`);
    await this.db.client.$transaction([
      this.db.client.totpCredential.deleteMany({ where: { userId, confirmedAt: null } }),
      // A confirmation that arrived in the middle makes this fail, instead of replacing the secret.
      this.db.client.totpCredential.create({ data: { userId, secret: sealed } }),
    ]);
    const label = encodeURIComponent(`${brand.name}:${email}`);
    const issuer = encodeURIComponent(brand.name);
    const uri = `otpauth://totp/${label}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;
    const svg = await QRCode.toString(uri, { type: 'svg', margin: 1 });
    return { secret, uri, qr: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}` };
  }

  /** `close` does to the sessions what the change asks for, together with it or not at all. */
  async confirm(
    userId: string,
    code: string,
    visitor: Visitor,
    close: (tx: AuthTx) => Promise<void>,
  ): Promise<string[]> {
    if ((await this.status(userId)).enabled) throw new ApiError('mfa_already_enabled');
    await this.limits.hit('second-factor:user', userId);
    const codes = await this.db.client.$transaction(async (tx) => {
      await lockPerson(tx, userId);
      if (!(await this.useTotp(userId, code.replace(/\s/g, ''), false, tx)))
        throw new ApiError('invalid_code');
      const created = await this.newRecoveryCodes(userId, tx);
      await close(tx);
      return created;
    });
    await this.limits.forget('second-factor:user', userId);
    await this.events.record('mfa_enabled', userId, visitor);
    return codes;
  }

  async replaceRecoveryCodes(userId: string, visitor: Visitor): Promise<string[]> {
    if (!(await this.status(userId)).enabled) throw new ApiError('not_found');
    const codes = await this.db.client.$transaction((tx) => this.newRecoveryCodes(userId, tx));
    await this.events.record('recovery_codes_replaced', userId, visitor);
    return codes;
  }

  private async newRecoveryCodes(userId: string, tx: AuthTx): Promise<string[]> {
    const codes = Array.from({ length: RECOVERY_CODES }, newRecoveryCode);
    await tx.recoveryCode.deleteMany({ where: { userId } });
    await tx.recoveryCode.createMany({
      data: codes.map((code) => ({
        userId,
        codeHash: this.crypto.recoveryCodeHash(userId, code),
      })),
    });
    return codes;
  }

  async disable(
    userId: string,
    visitor: Visitor,
    close: (tx: AuthTx) => Promise<void>,
  ): Promise<void> {
    const removed = await this.db.client.$transaction(async (tx) => {
      await lockPerson(tx, userId);
      const { count } = await tx.totpCredential.deleteMany({ where: { userId } });
      await tx.recoveryCode.deleteMany({ where: { userId } });
      // A sign-in half way would record in its session a proof that no longer exists.
      await tx.authFlow.updateMany({
        where: { userId, kind: 'mfa', consumedAt: null },
        data: { consumedAt: new Date() },
      });
      await close(tx);
      return count;
    });
    if (removed) await this.events.record('mfa_disabled', userId, visitor);
  }
}
