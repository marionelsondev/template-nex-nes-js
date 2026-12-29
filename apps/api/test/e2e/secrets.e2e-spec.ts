import { jest } from '@jest/globals';
import type { RecoveryCodes, TotpEnrollment } from '@app/shared';
import { currentStep, totpAt } from '../../src/crypto/totp.js';
import { createTestApp, PASSWORD, type TestApp, WEB_URL } from '../support/app.js';

const NEW_PASSWORD = 'outra senha comprida de teste';

/**
 * A file of its own: nestjs-pino has one logger per process, so only the first application of a file
 * chooses the level.
 */
let app: TestApp;
let log = '';
const secrets = new Set<string>();

/** Every way in once, with the log at its most talkative, keeping each secret that passes. */
beforeAll(async () => {
  // Before the application exists: pino then writes here, and not straight to the descriptor.
  jest.spyOn(process.stdout, 'write').mockImplementation((line) => {
    log += String(line);
    return true;
  });
  app = await createTestApp({ LOG_LEVEL: 'trace' });
  const email = 'segredo@example.com';
  const browser = app.browser();
  const post = async (path: string, body?: object, expected = 200) => {
    const response = await browser.post(path, body, {
      Referer: `${WEB_URL}/login?code=segredo-no-referer`,
    });
    expect(response.status).toBe(expected);
    for (const value of browser.cookies.values()) secrets.add(value);
    return response;
  };
  const mailed = async (subject: RegExp) => {
    const { code = '' } = await app.lastEmail(email, subject);
    secrets.add(code);
    return code;
  };
  for (const secret of [PASSWORD, NEW_PASSWORD, 'segredo-no-referer', 'segredo-na-busca'])
    secrets.add(secret);

  await post('/api/auth/sign-up', { name: 'Segredo', email, password: PASSWORD });
  await post('/api/auth/sign-up/confirm', { code: await mailed(/código/) });
  const { secret } = (await post('/api/me/mfa/totp')).body as TotpEnrollment;
  const code = totpAt(secret, currentStep());
  secrets.add(secret).add(code);
  const { recoveryCodes } = (await post('/api/me/mfa/totp/confirm', { code }))
    .body as RecoveryCodes;
  for (const recovery of recoveryCodes) secrets.add(recovery).add(recovery.replaceAll('-', ''));
  await post('/api/auth/sign-in', { email, password: PASSWORD });
  await post('/api/auth/mfa', { code: recoveryCodes[0] });
  await post('/api/auth/reauthenticate', { password: PASSWORD }, 204);
  await post('/api/auth/password/forgot', { email });
  await post('/api/auth/password/reset', {
    code: await mailed(/trocar a senha/),
    password: NEW_PASSWORD,
  });
  await browser.get('/api/auth/provider/sso/callback?code=segredo-na-busca&state=x');
  // Half way, so the flow is still open in the database.
  await post('/api/auth/password/forgot', { email });
  await mailed(/trocar a senha/);

  // An error of the database: its message repeats the query.
  await app.sql('ALTER TABLE password_credentials RENAME TO moved');
  const failed = await post('/api/auth/sign-in', { email, password: NEW_PASSWORD }, 500);
  await app.sql('ALTER TABLE moved RENAME TO password_credentials');
  expect(failed.body).toMatchObject({ code: 'internal_error' });
  expect(failed.text).not.toMatch(/prisma|password_credentials/i);
});
afterAll(async () => {
  await app?.close();
  jest.restoreAllMocks();
});

/** Six digits also appear by chance inside a time or an id, so a short secret has to be whole. */
const leakedIn = (text: string) =>
  [...secrets].filter((secret) =>
    secret.length > 6 ? text.includes(secret) : new RegExp(`\\b${secret}\\b`).test(text),
  );

it('no secret is readable in the database', async () => {
  const columns = await app.sql<{ table: string; column: string }>(
    `SELECT c.table_name AS table, c.column_name AS column FROM information_schema.columns c
       JOIN information_schema.tables t USING (table_schema, table_name)
      WHERE t.table_schema = 'public' AND t.table_type = 'BASE TABLE'
        AND c.data_type IN ('text', 'character varying', 'jsonb', 'json', 'ARRAY', 'bytea')`,
  );
  expect(columns).toEqual(
    expect.arrayContaining([
      { table: 'sessions', column: 'token_hash' },
      { table: 'auth_flows', column: 'payload' },
      { table: 'totp_credentials', column: 'secret' },
      { table: 'recovery_codes', column: 'code_hash' },
      { table: 'password_credentials', column: 'hash' },
      { table: 'security_events', column: 'details' },
      { table: 'rate_limits', column: 'key' },
    ]),
  );
  const leaks: string[] = [];
  for (const { table, column } of columns) {
    const rows = await app.sql<{ value: string | null }>(
      `SELECT "${column}"::text AS value FROM "${table}"`,
    );
    if (leakedIn(rows.map(({ value }) => value).join('\n')).length)
      leaks.push(`${table}.${column}`);
  }
  expect(leaks).toEqual([]);
});

it('no secret is in the log, not even when the database fails', () => {
  // The capture works, and saw the requests that carried them.
  for (const path of ['sign-up/confirm', 'mfa', 'password/reset', 'provider/sso/callback'])
    expect(log).toContain(`"url":"/api/auth/${path}"`);
  expect(log).toContain('Prisma P2021');
  expect(leakedIn(log)).toEqual([]);
  expect(log).not.toContain('$argon2id$');
});
