import { randomUUID } from 'node:crypto';
import type { RecoveryCodes, SecurityEventView, SessionView, TotpEnrollment } from '@app/shared';
import type { Response } from 'supertest';
import { currentStep, totpAt } from '../../src/crypto/totp.js';
import {
  type Browser,
  createTenant,
  createTestApp,
  enableMfa,
  PASSWORD,
  signUp,
  type TestApp,
} from '../support/app.js';

const NEW_PASSWORD = 'outra senha comprida de teste';

/** Such as "200 signed_in" or "403 reauthentication_required". */
function outcome({ status, body }: Response): string {
  const { next, code } = (body ?? {}) as { next?: string; code?: string };
  return [status, next ?? code].filter(Boolean).join(' ');
}

let app: TestApp;

/** A person with an account, in a browser of their own. */
async function person(name: string) {
  const email = `${name}@example.com`;
  const browser = app.browser();
  const { id } = await signUp(app, browser, name, email);
  return { id, email, browser };
}

const signIn = (browser: Browser, email: string, password = PASSWORD) =>
  browser.post('/api/auth/sign-in', { email, password });

/** The same person in another browser. */
async function anotherBrowser(email: string): Promise<Browser> {
  const browser = app.browser();
  expect(outcome(await signIn(browser, email))).toBe('200 signed_in');
  return browser;
}

const isIn = async (browser: Browser) => (await browser.get('/api/me')).status === 200;

/** Does it and tells whether the token of before still enters. */
async function oldTokenAfter(browser: Browser, action: () => Promise<unknown>): Promise<boolean> {
  const thief = app.browser();
  for (const [name, value] of browser.cookies) thief.cookies.set(name, value);
  await action();
  return isIn(thief);
}

const sessionsOf = async (browser: Browser) =>
  (await browser.get('/api/me/sessions')).body as SessionView[];

/** Moves the dates of every session of the person to the past. */
const age = (userId: string, column: 'authenticated_at' | 'last_seen_at', time: string) =>
  app.sql(`UPDATE sessions SET ${column} = now() - $2::interval WHERE user_id = $1`, [
    userId,
    time,
  ]);

/** Leaves the account with these providers and no password. */
async function onlyProviders(userId: string, ...providers: string[]): Promise<string[]> {
  await app.sql('DELETE FROM password_credentials WHERE user_id = $1', [userId]);
  const ids = providers.map(() => randomUUID());
  for (const [index, provider] of providers.entries())
    await app.sql(
      `INSERT INTO external_identities (id, user_id, provider, issuer, subject)
       VALUES ($1, $2, $3, $4, gen_random_uuid())`,
      [ids[index], userId, provider, `https://${provider}.example`],
    );
  return ids;
}

beforeAll(async () => {
  app = await createTestApp();
});
afterAll(() => app?.close());

describe('sessions', () => {
  it('lists the ones of the person and ends one, or all the others', async () => {
    const { email, browser } = await person('ana');
    const stranger = await person('estranho');
    const [phone, tablet, work] = [
      await anotherBrowser(email),
      await anotherBrowser(email),
      await anotherBrowser(email),
    ];
    const list = await sessionsOf(browser);
    expect(list).toHaveLength(4);
    expect(list.filter(({ current }) => current).map(({ ip }) => ip)).toEqual([browser.ip]);
    expect(JSON.stringify(list)).not.toMatch(/token|hash/i);

    const target = list.find(({ ip }) => ip === phone.ip)?.id ?? '';
    // Of somebody else, it is the same as one that does not exist.
    expect(outcome(await stranger.browser.delete(`/api/me/sessions/${target}`))).toBe(
      '404 not_found',
    );
    expect(await isIn(phone)).toBe(true);
    expect((await browser.delete(`/api/me/sessions/${target}`)).status).toBe(204);
    expect(await Promise.all([phone, tablet, work].map(isIn))).toEqual([false, true, true]);

    expect((await browser.post('/api/me/sessions/revoke-others')).status).toBe(204);
    expect(await Promise.all([browser, tablet, work].map(isIn))).toEqual([true, false, false]);
    expect(await sessionsOf(browser)).toHaveLength(1);
    expect(await isIn(stranger.browser)).toBe(true);
  });

  it('ends after 7 days without use, and use starts the count again', async () => {
    const { id, browser } = await person('bia');
    await age(id, 'last_seen_at', '6 days 23 hours');
    expect(await isIn(browser)).toBe(true);
    const [session] = await app.sql<{ fresh: boolean }>(
      `SELECT last_seen_at > now() - interval '1 minute' AS fresh FROM sessions WHERE user_id = $1`,
      [id],
    );
    expect(session?.fresh).toBe(true);
    await age(id, 'last_seen_at', '7 days 1 second');
    expect(await isIn(browser)).toBe(false);
  });

  it('ends after 30 days even in use, and neither use nor a new token extends it', async () => {
    const { id, browser } = await person('caio');
    const limit = async () => {
      const [row] = await app.sql<{ expires_at: Date; days: number }>(
        `SELECT expires_at, round(extract(epoch FROM expires_at - created_at) / 86400)::int AS days
           FROM sessions WHERE user_id = $1`,
        [id],
      );
      return row;
    };
    const before = await limit();
    expect(before?.days).toBe(30);
    await age(id, 'last_seen_at', '1 day');
    await browser.post('/api/auth/reauthenticate', { password: PASSWORD });
    expect(await limit()).toEqual(before);
    await app.sql('UPDATE sessions SET expires_at = now() WHERE user_id = $1', [id]);
    expect(await isIn(browser)).toBe(false);
  });

  it('stop at once when the person is disabled', async () => {
    const { id, browser } = await person('davi');
    await app.sql('UPDATE users SET disabled_at = now() WHERE id = $1', [id]);
    expect(await isIn(browser)).toBe(false);
  });
});

describe('step-up', () => {
  const reauthenticate = (browser: Browser, body: object) =>
    browser.post('/api/auth/reauthenticate', body);
  const enroll = (browser: Browser) => browser.post('/api/me/mfa/totp');

  it('every sensitive route asks for a proof of the last ten minutes', async () => {
    const { id, email, browser } = await person('eva');
    await age(id, 'authenticated_at', '10 minutes');
    const answers = [
      await browser.post('/api/me/password', { password: NEW_PASSWORD }),
      await enroll(browser),
      await browser.post('/api/me/mfa/totp/confirm', { code: '123456' }),
      await browser.delete('/api/me/mfa/totp'),
      await browser.post('/api/me/mfa/recovery-codes'),
      await browser.delete(`/api/me/identities/${randomUUID()}`),
    ];
    expect(new Set(answers.map(outcome))).toEqual(new Set(['403 reauthentication_required']));
    expect(outcome(await signIn(app.browser(), email))).toBe('200 signed_in');
  });

  it('the password renews only this session, with a new token', async () => {
    const { id, email, browser } = await person('fabio');
    const other = await anotherBrowser(email);
    await age(id, 'authenticated_at', '11 minutes');
    expect(outcome(await reauthenticate(browser, { password: 'errada' }))).toBe(
      '401 invalid_credentials',
    );
    expect(outcome(await enroll(browser))).toBe('403 reauthentication_required');

    expect(
      await oldTokenAfter(browser, () => reauthenticate(browser, { password: PASSWORD })),
    ).toBe(false);
    expect((await enroll(browser)).status).toBe(200);
    expect(outcome(await enroll(other))).toBe('403 reauthentication_required');
  });

  it('the code is enough only for an account without a password', async () => {
    const { id, browser } = await person('gabi');
    const mfa = await enableMfa(app, browser);
    await age(id, 'authenticated_at', '11 minutes');
    expect(outcome(await reauthenticate(browser, { code: await mfa.code() }))).toBe(
      '401 invalid_credentials',
    );
    await onlyProviders(id, 'google');
    expect(outcome(await reauthenticate(browser, { password: PASSWORD }))).toBe(
      '401 invalid_credentials',
    );
    expect(outcome(await reauthenticate(browser, { code: 'AAAA-AAAA-AAAA' }))).toBe(
      '400 invalid_code',
    );
    expect((await reauthenticate(browser, { code: await mfa.code() })).status).toBe(204);
    expect((await browser.post('/api/me/mfa/recovery-codes')).status).toBe(200);
  });

  it('a stolen session does not get to guess the password', async () => {
    const { browser } = await person('hugo');
    const guesses = await Promise.all(
      Array.from({ length: 12 }, () => reauthenticate(browser, { password: 'um palpite' })),
    );
    expect(guesses.map(outcome).filter((one) => one.startsWith('401'))).toHaveLength(10);
    const refused = await reauthenticate(browser, { password: PASSWORD });
    expect(outcome(refused)).toBe('429 too_many_requests');
    expect(Number(refused.get('Retry-After'))).toBeGreaterThan(14 * 60);
  });
});

describe('password change', () => {
  it('ends the other sessions, gives this one a new token and warns the person', async () => {
    const { email, browser } = await person('igor');
    const other = await anotherBrowser(email);
    const change = async () =>
      expect((await browser.post('/api/me/password', { password: NEW_PASSWORD })).status).toBe(204);
    expect(await oldTokenAfter(browser, change)).toBe(false);
    expect(await isIn(browser)).toBe(true);
    expect(await isIn(other)).toBe(false);
    expect((await app.lastEmail(email, /Aviso de segurança/)).lines[0]).toContain('Senha alterada');
    expect(outcome(await signIn(app.browser(), email))).toBe('401 invalid_credentials');
    expect(outcome(await signIn(app.browser(), email, NEW_PASSWORD))).toBe('200 signed_in');
  });

  it('ends a sign-in half way and a reset already asked for', async () => {
    const { email, browser } = await person('joana');
    const mfa = await enableMfa(app, browser);
    const [waiting, resetting] = [app.browser(), app.browser()];
    expect(outcome(await signIn(waiting, email))).toBe('200 mfa');
    await resetting.post('/api/auth/password/forgot', { email });
    const { code } = await app.lastEmail(email, /trocar a senha/);
    await browser.post('/api/me/password', { password: NEW_PASSWORD });
    expect(outcome(await waiting.post('/api/auth/mfa', { code: await mfa.code() }))).toBe(
      '400 flow_expired',
    );
    expect(
      outcome(await resetting.post('/api/auth/password/reset', { code, password: PASSWORD })),
    ).toBe('400 flow_expired');
  });
});

describe('the cost of a password', () => {
  // Each one takes a place in a queue that the sign-in of everybody uses.
  it('no session can ask for more than ten changes an hour', async () => {
    const { browser } = await person('quiteria');
    const change = () => browser.post('/api/me/password', { password: NEW_PASSWORD });
    const answers = (await Promise.all(Array.from({ length: 12 }, change))).map(outcome);
    expect(answers.filter((one) => one === '429 too_many_requests')).toHaveLength(2);
    // The first one changed the token that all the others presented.
    expect(answers.filter((one) => one === '204')).toHaveLength(1);
  });

  it('proving the identity counts even when the password is right', async () => {
    const { browser } = await person('rui');
    const prove = () => browser.post('/api/auth/reauthenticate', { password: PASSWORD });
    for (let time = 0; time < 10; time += 1) expect(outcome(await prove())).toBe('204');
    expect(outcome(await prove())).toBe('429 too_many_requests');
  });
});

describe('security history', () => {
  it('is not pushed out by the failures that anybody can cause', async () => {
    const { id, browser } = await person('sara');
    await app.sql(
      `INSERT INTO security_events (id, type, user_id, created_at)
       SELECT gen_random_uuid(), 'sign_in_failed', $1, now() + n * interval '1 second'
         FROM generate_series(1, 60) AS n`,
      [id],
    );
    const events = (await browser.get('/api/me/events')).body as SecurityEventView[];
    expect(events.map(({ type }) => type)).toEqual([
      ...Array.from({ length: 10 }, () => 'sign_in_failed'),
      'account_created',
    ]);
  });
});

describe('two-step verification', () => {
  it('protects only after the first code, and then ends the sessions without it', async () => {
    const { email, browser } = await person('karina');
    const { secret } = (await browser.post('/api/me/mfa/totp')).body as TotpEnrollment;
    const confirm = (code: string) => browser.post('/api/me/mfa/totp/confirm', { code });
    expect(outcome(await confirm('AAAAAA'))).toBe('400 invalid_code');
    const other = await anotherBrowser(email);

    const code = totpAt(secret, currentStep());
    expect(
      await oldTokenAfter(browser, async () => expect((await confirm(code)).status).toBe(200)),
    ).toBe(false);
    expect(await isIn(browser)).toBe(true);
    expect(await isIn(other)).toBe(false);
    expect(outcome(await browser.post('/api/me/mfa/totp'))).toBe('409 mfa_already_enabled');

    expect(outcome(await signIn(other, email))).toBe('200 mfa');
    // The code that turned it on was already used.
    expect(outcome(await other.post('/api/auth/mfa', { code }))).toBe('400 invalid_code');
  });

  it('new recovery codes replace the ones before', async () => {
    const { email, browser } = await person('lia');
    const { recoveryCodes: before } = await enableMfa(app, browser);
    const { recoveryCodes: after } = (await browser.post('/api/me/mfa/recovery-codes'))
      .body as RecoveryCodes;
    expect(new Set([...before, ...after]).size).toBe(20);
    const other = app.browser();
    await signIn(other, email);
    expect(outcome(await other.post('/api/auth/mfa', { code: before[0] }))).toBe(
      '400 invalid_code',
    );
    expect(outcome(await other.post('/api/auth/mfa', { code: after[0] }))).toBe('200 signed_in');
  });

  it('turned off, the session no longer reaches a tenant that requires it', async () => {
    const { email, browser } = await person('marta');
    const tenantId = await createTenant(browser, 'Marta Ltda');
    const mfa = await enableMfa(app, browser);
    await app.sql('UPDATE tenants SET require_mfa = true WHERE id = $1', [tenantId]);
    expect((await browser.get('/api/tenant/members')).status).toBe(200);
    const other = app.browser();
    await signIn(other, email);
    await other.post('/api/auth/mfa', { code: await mfa.code() });
    expect(await isIn(other)).toBe(true);

    const disable = async () => expect((await browser.delete('/api/me/mfa/totp')).status).toBe(204);
    expect(await oldTokenAfter(browser, disable)).toBe(false);
    expect(outcome(await browser.get('/api/tenant/members'))).toBe('403 mfa_required');
    expect(await isIn(other)).toBe(false);
    expect((await browser.get('/api/me/security')).body).toMatchObject({
      mfa: { enabled: false, recoveryCodesLeft: 0 },
    });
    expect(outcome(await signIn(other, email))).toBe('200 signed_in');
  });
});

describe('external accounts', () => {
  it('two removals at the same time leave one way in', async () => {
    const { id, browser } = await person('nina');
    const ids = await onlyProviders(id, 'google', 'sso');
    const answers = await Promise.all(
      ids.map((identity) => browser.delete(`/api/me/identities/${identity}`)),
    );
    expect(answers.map(outcome).sort()).toEqual(['204', '409 conflict']);
    expect((await browser.get('/api/me/security')).body).toMatchObject({
      hasPassword: false,
      identities: [{ email: null }],
    });
  });

  it('are removed only by their person, who keeps the password', async () => {
    const olga = await person('olga');
    const stranger = await person('paulo');
    const [identity = ''] = await onlyProviders(olga.id, 'google');
    const unlink = (browser: Browser) => browser.delete(`/api/me/identities/${identity}`);
    expect(outcome(await unlink(stranger.browser))).toBe('404 not_found');
    expect(outcome(await unlink(olga.browser))).toBe('409 conflict');
    await olga.browser.post('/api/me/password', { password: NEW_PASSWORD });
    expect((await unlink(olga.browser)).status).toBe(204);
  });
});
