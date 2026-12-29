import { jest } from '@jest/globals';
import { AuthService } from '../../src/auth/auth.service.js';
import { SecondFactorService } from '../../src/auth/second-factor.service.js';
import { SessionsService } from '../../src/auth/sessions.service.js';
import { PasswordsService } from '../../src/crypto/passwords.service.js';
import {
  type Browser,
  createTenant,
  createTestApp,
  enableMfa,
  PASSWORD,
  signUp,
  type TestApp,
} from '../support/app.js';
import { CLIENT, createOidcProvider, type OidcProvider } from '../support/oidc-provider.js';
import { outcome } from '../support/routes.js';

const NEW_PASSWORD = 'outra senha comprida de teste';
const THIRD_PASSWORD = 'mais uma senha comprida de teste';

let app: TestApp;
let sso: OidcProvider;

beforeAll(async () => {
  sso = await createOidcProvider();
  app = await createTestApp({
    OIDC_ISSUER: sso.issuer,
    OIDC_CLIENT_ID: CLIENT.id,
    OIDC_CLIENT_SECRET: CLIENT.secret,
  });
});
afterEach(() => jest.restoreAllMocks());
afterAll(async () => {
  await app?.close();
  await sso?.close();
});

/**
 * The next call of this method takes as long as `action`: what a request read before is already old
 * when it goes on. Without this, the races below would depend on luck.
 */
function during<T extends object>(target: T, method: keyof T, action: () => Promise<unknown>) {
  const real = (target[method] as (...input: unknown[]) => Promise<unknown>).bind(target);
  const spy = jest.spyOn(target as Record<string, () => Promise<unknown>>, method as string);
  spy.mockImplementationOnce(async (...input: unknown[]) => {
    const result = await real(...input);
    await action();
    return result;
  });
}

async function person(name: string) {
  const email = `${name}@example.com`;
  const browser = app.browser();
  const { id } = await signUp(app, browser, name, email);
  return { id, email, browser };
}

const signIn = (browser: Browser, email: string, password = PASSWORD) =>
  browser.post('/api/auth/sign-in', { email, password });
const isIn = async (browser: Browser) => (await browser.get('/api/me')).status === 200;
const done = async (response: Promise<{ status: number }>) =>
  expect([200, 204]).toContain((await response).status);

async function reset(email: string) {
  const browser = app.browser();
  await done(browser.post('/api/auth/password/forgot', { email }));
  const { code } = await app.lastEmail(email, /trocar a senha/);
  await done(browser.post('/api/auth/password/reset', { code, password: NEW_PASSWORD }));
}

/** Follows the provider until the callback, which the caller sends. */
async function atProvider(browser: Browser, sub: string, email: string, purpose = 'sign_in') {
  const { headers } = await browser.get(`/api/auth/provider/sso/start?purpose=${purpose}`);
  return sso.authorize(headers.location ?? '', { claims: { sub, email, name: sub } });
}

describe('a sign-in that started before', () => {
  it('a password reset does not enter with the old password', async () => {
    const { email } = await person('ana');
    const attacker = app.browser();
    during(app.nest.get(PasswordsService), 'verify', () => reset(email));
    expect(outcome(await signIn(attacker, email))).toBe('401 invalid_credentials');
    expect(await isIn(attacker)).toBe(false);
    expect(outcome(await signIn(attacker, email, NEW_PASSWORD))).toBe('200');
  });

  it('a password change does not enter with the old password', async () => {
    const { email, browser } = await person('bia');
    const attacker = app.browser();
    during(app.nest.get(PasswordsService), 'verify', () =>
      done(browser.post('/api/me/password', { password: NEW_PASSWORD })),
    );
    expect(outcome(await signIn(attacker, email))).toBe('401 invalid_credentials');
    expect(await isIn(attacker)).toBe(false);
  });

  it('the second factor was turned on has to give it', async () => {
    const { id, email, browser } = await person('caio');
    await done(browser.post('/api/me/mfa/totp'));
    const attacker = app.browser();
    // As the confirmation of the authenticator does, but slow: it holds the person, then writes.
    const [answer] = await Promise.all([
      signIn(attacker, email),
      app.sql(
        `WITH held AS MATERIALIZED (SELECT id FROM users WHERE id = $1 FOR UPDATE),
              slept AS MATERIALIZED (SELECT id, pg_sleep(2) FROM held)
         UPDATE totp_credentials SET confirmed_at = now() FROM slept WHERE user_id = slept.id`,
        [id],
      ),
    ]);
    expect(answer.body).toMatchObject({ next: 'mfa' });
    expect(await isIn(attacker)).toBe(false);
  });

  it('the second factor was turned off does not keep its proof', async () => {
    const { email, browser } = await person('eva');
    const mfa = await enableMfa(app, browser);
    const other = app.browser();
    await signIn(other, email);
    const code = await mfa.code();
    during(app.nest.get(SecondFactorService), 'verify', () =>
      done(browser.delete('/api/me/mfa/totp')),
    );
    expect(outcome(await other.post('/api/auth/mfa', { code }))).toBe('400 flow_expired');
    expect(await isIn(other)).toBe(false);
  });

  it('a password reset does not enter with the external account it removed', async () => {
    const attacker = app.browser();
    await attacker.get(await atProvider(attacker, 'fabio', 'fabio@example.com'));
    expect(await isIn(attacker)).toBe(true);
    const back = await atProvider(attacker, 'fabio', 'fabio@example.com');
    const auth = app.nest.get(AuthService);
    const enter = auth.enter.bind(auth);
    jest.spyOn(auth, 'enter').mockImplementationOnce(async (...input) => {
      await reset('fabio@example.com');
      return enter(...input);
    });
    expect((await attacker.get(back)).headers.location).toContain('error=provider_failed');
    expect(await isIn(attacker)).toBe(false);
  });
});

describe('a session that ended or changed in the middle of a request', () => {
  it('does not choose a password after the reset', async () => {
    const { email, browser: attacker } = await person('gabi');
    during(app.nest.get(PasswordsService), 'refuseBreached', () => reset(email));
    expect(outcome(await attacker.post('/api/me/password', { password: THIRD_PASSWORD }))).toBe(
      '401 unauthenticated',
    );
    expect(outcome(await signIn(app.browser(), email, NEW_PASSWORD))).toBe('200');
  });

  it('does not link an external account after the reset', async () => {
    const { id, email, browser: attacker } = await person('hugo');
    const back = await atProvider(attacker, 'hugo-invasor', email, 'link');
    during(app.nest.get(SessionsService), 'find', () => reset(email));
    await attacker.get(back);
    expect(await app.sql('SELECT id FROM external_identities WHERE user_id = $1', [id])).toEqual(
      [],
    );
  });

  it('does not turn on the second factor after the reset', async () => {
    const { id, email, browser: attacker } = await person('igor');
    const service = app.nest.get(SecondFactorService);
    const confirm = service.confirm.bind(service);
    jest.spyOn(service, 'confirm').mockImplementationOnce(async (...input) => {
      await reset(email);
      return confirm(...input);
    });
    await expect(enableMfa(app, attacker)).rejects.toThrow('401');
    expect(
      await app.sql('SELECT confirmed_at FROM totp_credentials WHERE user_id = $1', [id]),
    ).toEqual([{ confirmed_at: null }]);
  });

  it('does not get back the second factor that was turned off', async () => {
    const { id, browser } = await person('joana');
    const tenantId = await createTenant(browser, 'Joana Ltda');
    await enableMfa(app, browser);
    await app.sql('UPDATE tenants SET require_mfa = true WHERE id = $1', [tenantId]);
    during(app.nest.get(PasswordsService), 'verify', () =>
      done(browser.delete('/api/me/mfa/totp')),
    );
    expect(outcome(await browser.post('/api/auth/reauthenticate', { password: PASSWORD }))).toBe(
      '401 unauthenticated',
    );
    expect(outcome(await browser.get('/api/tenant/members'))).toBe('403 mfa_required');
    expect(await app.sql('SELECT methods FROM sessions WHERE user_id = $1', [id])).toEqual([
      { methods: ['pwd', 'email'] },
    ]);
  });
});
