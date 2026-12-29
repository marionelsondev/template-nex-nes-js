import { randomBytes } from 'node:crypto';
import { InvalidEnvironmentError, parseConfig } from './env.js';

const key = () => randomBytes(32).toString('base64url');

const development = {
  WEB_URL: 'http://localhost:3400',
  DATABASE_URL: 'postgresql://app_runtime:runtime-secret@localhost/app',
  DATABASE_URL_AUTH: 'postgresql://app_auth:auth-secret@localhost/app',
  AUTH_PEPPER: key(),
  AUTH_ENCRYPTION_KEYS: `${key()},${key()}`,
};
const production = {
  ...development,
  NODE_ENV: 'production',
  WEB_URL: 'https://app.example.com',
  SMTP_URL: 'smtps://user:smtp-secret@mail.example.com',
  EMAIL_FROM: 'App <app@example.com>',
};

function refusal(source: NodeJS.ProcessEnv): string {
  try {
    parseConfig(source);
  } catch (error) {
    if (error instanceof InvalidEnvironmentError) return error.message;
    throw error;
  }
  return 'accepted';
}

describe('parseConfig', () => {
  it('accepts a complete environment and keeps only the origin of WEB_URL', () => {
    const config = parseConfig({ ...production, WEB_URL: 'https://app.example.com/path?x=1' });
    expect(config.WEB_URL).toBe('https://app.example.com');
    expect(config.AUTH_PEPPER).toHaveLength(32);
    expect(config.AUTH_ENCRYPTION_KEYS).toHaveLength(2);
    expect(config.AUTH_BREACHED_PASSWORDS).toBe(true);
  });

  it('reads an empty line as a missing one', () => {
    expect(parseConfig({ ...development, SMTP_URL: '  ' }).SMTP_URL).toBeUndefined();
  });

  it.each<[string, NodeJS.ProcessEnv]>([
    ['WEB_URL', { WEB_URL: undefined }],
    ['WEB_URL', { WEB_URL: 'localhost:3400' }],
    ['DATABASE_URL', { DATABASE_URL: 'mysql://root:runtime-secret@localhost/app' }],
    ['DATABASE_URL_AUTH', { DATABASE_URL_AUTH: undefined }],
    ['DATABASE_URL_AUTH', { DATABASE_URL_AUTH: development.DATABASE_URL }],
    ['AUTH_PEPPER', { AUTH_PEPPER: undefined }],
    ['AUTH_PEPPER', { AUTH_PEPPER: 'pepper-secret' }],
    ['AUTH_PEPPER', { AUTH_PEPPER: 'pepper secret with spaces' }],
    ['AUTH_ENCRYPTION_KEYS', { AUTH_ENCRYPTION_KEYS: undefined }],
    ['AUTH_ENCRYPTION_KEYS', { AUTH_ENCRYPTION_KEYS: `${key()},short-secret` }],
    ['GOOGLE_CLIENT_ID', { GOOGLE_CLIENT_SECRET: 'google-secret' }],
    ['OIDC_ISSUER', { OIDC_CLIENT_ID: 'id', OIDC_CLIENT_SECRET: 'oidc-secret' }],
    ['TRUSTED_PROXY_HOPS', { TRUSTED_PROXY_HOPS: '-1' }],
  ])('refuses %s in %j', (name, change) => {
    const message = refusal({ ...development, ...change });
    expect(message).toContain(`- ${name}`);
    expect(message).not.toContain('secret');
  });

  it.each<[string, NodeJS.ProcessEnv]>([
    ['WEB_URL', { WEB_URL: 'http://app.example.com' }],
    ['SMTP_URL', { SMTP_URL: '' }],
    ['EMAIL_FROM', { EMAIL_FROM: undefined }],
    ['EMAIL_OUTBOX_FILE', { EMAIL_OUTBOX_FILE: 'outbox-secret.jsonl' }],
    [
      'OIDC_ISSUER',
      {
        OIDC_ISSUER: 'http://id.example.com',
        OIDC_CLIENT_ID: 'id',
        OIDC_CLIENT_SECRET: 'oidc-secret',
      },
    ],
  ])('refuses %s in production in %j', (name, change) => {
    const message = refusal({ ...production, ...change });
    expect(message).toContain(`- ${name}:`);
    expect(message).not.toContain('secret');
    expect(refusal({ ...production, ...change, NODE_ENV: 'development' })).toBe('accepted');
  });
});
