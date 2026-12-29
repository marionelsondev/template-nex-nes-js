import type { AppConfig } from '../config/config.module.js';
import { CryptoService } from './crypto.service.js';
import { PasswordsService } from './passwords.service.js';

const service = (pepper = 1) => {
  const config = {
    AUTH_PEPPER: Buffer.alloc(32, pepper),
    AUTH_ENCRYPTION_KEYS: [Buffer.alloc(32)],
    AUTH_BREACHED_PASSWORDS: false,
  } as unknown as AppConfig;
  return new PasswordsService(config, new CryptoService(config));
};

/** A valid hash of no known password, and cheap to calculate. */
const CHEAP = `$argon2id$v=19$m=8,t=1,p=1$${'A'.repeat(22)}$${'A'.repeat(43)}`;

describe('PasswordsService', () => {
  const passwords = service();

  it('accepts only the right password', async () => {
    const hash = await passwords.hash('uma senha comprida');
    expect(hash).toMatch(/^\$argon2id\$v=19\$m=65536,t=3,p=1\$/);
    expect(await passwords.verify('uma senha comprida', hash)).toEqual({
      ok: true,
      outdated: false,
    });
    expect(await passwords.verify('uma senha compridA', hash)).toEqual({
      ok: false,
      outdated: false,
    });
  });

  it('needs the pepper: a copy of the database alone tests no password', async () => {
    const hash = await passwords.hash('uma senha comprida');
    expect((await service(2).verify('uma senha comprida', hash)).ok).toBe(false);
  });

  it('does the work of a real hash for an account that does not exist', async () => {
    await passwords.onModuleInit();
    const time = async (hash: string | null) => {
      const start = performance.now();
      expect((await passwords.verify('uma senha comprida', hash)).ok).toBe(false);
      return performance.now() - start;
    };
    expect(await time(null)).toBeGreaterThan((await time(CHEAP)) * 3);
  });

  it('asks to upgrade a hash with another cost, only for the right password', async () => {
    const { argon2Sync } = await import('node:crypto');
    const nonce = Buffer.alloc(16, 7);
    const cost = { memory: 19_456, passes: 2, parallelism: 1 };
    const message = new CryptoService({
      AUTH_PEPPER: Buffer.alloc(32, 1),
      AUTH_ENCRYPTION_KEYS: [],
    } as unknown as AppConfig).mac('password', 'uma senha comprida');
    const tag = argon2Sync('argon2id', { ...cost, message, nonce, tagLength: 32 });
    const text = (bytes: Buffer) => bytes.toString('base64').replace(/=+$/, '');
    const old = `$argon2id$v=19$m=19456,t=2,p=1$${text(nonce)}$${text(tag)}`;
    expect(await passwords.verify('uma senha comprida', old)).toEqual({ ok: true, outdated: true });
    expect(await passwords.verify('outra senha', old)).toEqual({ ok: false, outdated: false });
  });

  it('refuses a hash it does not understand instead of accepting it', async () => {
    await expect(passwords.verify('x', '$2b$10$abc')).rejects.toThrow('unknown format');
  });

  it('refuses who arrives with the queue full, and then works again', async () => {
    const burst = await Promise.allSettled(
      Array.from({ length: 4 + 64 + 1 }, () => passwords.verify('x', CHEAP)),
    );
    const refused = burst.filter((result) => result.status === 'rejected');
    expect(refused).toHaveLength(1);
    expect(refused[0]?.reason).toMatchObject({ code: 'too_many_requests' });
    const after = Array.from({ length: 4 + 64 }, () => passwords.verify('x', CHEAP));
    await expect(Promise.all(after)).resolves.toHaveLength(68);
  });
});
