import { randomBytes } from 'node:crypto';
import type { AppConfig } from '../config/config.module.js';
import { CryptoService } from './crypto.service.js';

const service = (...keys: Buffer[]) =>
  new CryptoService({ AUTH_PEPPER: Buffer.alloc(32, 1), AUTH_ENCRYPTION_KEYS: keys } as AppConfig);

describe('CryptoService', () => {
  const key = randomBytes(32);
  const crypto = service(key);

  it('opens what it closed, and never closes the same value the same way', () => {
    const sealed = crypto.encrypt('segredo é ação', 'totp:1');
    expect(crypto.decrypt(sealed, 'totp:1')).toBe('segredo é ação');
    expect(crypto.encrypt('segredo é ação', 'totp:1')).not.toBe(sealed);
  });

  it('refuses a value copied to another owner', () => {
    const sealed = crypto.encrypt('secret', 'totp:1');
    expect(() => crypto.decrypt(sealed, 'totp:2')).toThrow();
  });

  it('refuses a change in any part', () => {
    const parts = crypto.encrypt('secret', 'totp:1').split('.');
    for (const index of parts.keys()) {
      const changed = parts.map((part, at) =>
        at === index ? (part.startsWith('A') ? 'B' : 'A') + part.slice(1) : part,
      );
      expect(() => crypto.decrypt(changed.join('.'), 'totp:1')).toThrow();
    }
    // A shorter tag would be easier to guess.
    const [version, id, iv, body = ''] = parts;
    const short = Buffer.from(body, 'base64url').subarray(0, 8).toString('base64url');
    expect(() => crypto.decrypt([version, id, iv, short].join('.'), 'totp:1')).toThrow();
  });

  it('still opens old values after a rotation, and closes with the new key', () => {
    const old = crypto.encrypt('secret', 'totp:1');
    const rotated = service(randomBytes(32), key);
    expect(rotated.decrypt(old, 'totp:1')).toBe('secret');
    expect(() => crypto.decrypt(rotated.encrypt('secret', 'totp:1'), 'totp:1')).toThrow(
      'not configured',
    );
  });

  it('gives a different MAC to each purpose, flow and person', () => {
    expect(crypto.mac('password', 'x')).not.toEqual(crypto.mac('email-code', 'x'));
    expect(crypto.emailCodeHash('flow-1', '123456')).not.toBe(
      crypto.emailCodeHash('flow-2', '123456'),
    );
    expect(crypto.recoveryCodeHash('1', 'abcd-efgh-jklm')).toBe(
      crypto.recoveryCodeHash('1', 'ABCDEFGHJKLM'),
    );
    expect(crypto.recoveryCodeHash('1', 'ABCD')).not.toBe(crypto.recoveryCodeHash('2', 'ABCD'));
  });
});
