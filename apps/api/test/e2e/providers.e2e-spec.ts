import { randomUUID } from 'node:crypto';
import type { AuthOptions, MeResponse, SecurityView } from '@app/shared';
import { jest } from '@jest/globals';
import {
  type Browser,
  createTestApp,
  enableMfa,
  PASSWORD,
  signUp,
  type TestApp,
  WEB_URL,
} from '../support/app.js';
import {
  type Answer,
  CLIENT,
  createOidcProvider,
  type OidcProvider,
} from '../support/oidc-provider.js';
import { outcome } from '../support/routes.js';

const GOOGLE = 'https://accounts.google.com';

let app: TestApp;
let sso: OidcProvider;
let google: OidcProvider;

beforeAll(async () => {
  sso = await createOidcProvider();
  google = await createOidcProvider({ issuer: GOOGLE });
  // The address of Google is fixed in the code, so only the network is replaced.
  const network = globalThis.fetch;
  jest.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    return network(url.replace(GOOGLE, google.address), init);
  });
  app = await createTestApp({
    OIDC_NAME: 'Entrada da empresa',
    OIDC_ISSUER: sso.issuer,
    OIDC_CLIENT_ID: CLIENT.id,
    OIDC_CLIENT_SECRET: CLIENT.secret,
    GOOGLE_CLIENT_ID: CLIENT.id,
    GOOGLE_CLIENT_SECRET: CLIENT.secret,
  });
});

afterAll(async () => {
  await app?.close();
  await Promise.all([sso?.close(), google?.close()]);
  jest.restoreAllMocks();
});

const start = (browser: Browser, query: Record<string, string> = {}, id = 'sso') =>
  browser.get(`/api/auth/provider/${id}/start?${new URLSearchParams(query).toString()}`);

/** From the button to the return. Gives the path of the web where the person ends. */
async function pass(
  browser: Browser,
  answer: Answer,
  query: Record<string, string> = {},
  id = 'sso',
): Promise<string | undefined> {
  const { headers } = await start(browser, query, id);
  const provider = id === 'google' ? google : sso;
  const back = await browser.get(provider.authorize(headers.location ?? '', answer));
  expect(back.status).toBe(303);
  return back.headers.location;
}

const who = (sub: string, email = `${sub}@example.com`) => ({ sub, email, name: sub });
const meOf = async (browser: Browser) => (await browser.get('/api/me')).body as MeResponse;
const signedOut = async (browser: Browser) =>
  expect(outcome(await browser.get('/api/me'))).toBe('401 unauthenticated');
const identitiesOf = async (browser: Browser) =>
  ((await browser.get('/api/me/security')).body as SecurityView).identities.length;
const failed = (error = 'provider_failed', returnTo = '/') =>
  `/login?${new URLSearchParams({ error, returnTo }).toString()}`;
const age = (userId: string) =>
  app.sql(
    `UPDATE sessions SET authenticated_at = now() - interval '11 minutes' WHERE user_id = $1`,
    [userId],
  );
/** A route that asks for a recent proof of identity, and refuses the rest of this request. */
const sensitive = async (browser: Browser) =>
  outcome(await browser.delete(`/api/me/identities/${randomUUID()}`));

async function member(name: string) {
  const browser = app.browser();
  return { browser, ...(await signUp(app, browser, name, `${name.toLowerCase()}@example.com`)) };
}

describe('signing in', () => {
  it('creates the account, and finds it again by the subject even with another e-mail', async () => {
    const browser = app.browser();
    expect((await browser.get('/api/auth/options')).body).toEqual({
      providers: [
        { id: 'google', name: 'Google' },
        { id: 'sso', name: 'Entrada da empresa' },
      ],
    } satisfies AuthOptions);
    const { status, headers } = await start(browser);
    expect(status).toBe(303);
    const query = Object.fromEntries(new URL(headers.location ?? '').searchParams);
    expect(query).toMatchObject({
      response_type: 'code',
      client_id: CLIENT.id,
      redirect_uri: `${WEB_URL}/api/auth/provider/sso/callback`,
      code_challenge_method: 'S256',
    });

    const claims = { sub: 'nova', email: 'Nova@Example.com', name: 'Nova Pessoa' };
    expect(await pass(browser, { claims }, { returnTo: '/items?status=todo' })).toBe(
      '/items?status=todo',
    );
    const { user } = await meOf(browser);
    expect(user).toMatchObject({ name: 'Nova Pessoa', email: 'nova@example.com' });

    const other = app.browser();
    expect(await pass(other, { claims: who('nova', 'mudou@example.com') })).toBe('/');
    expect((await meOf(other)).user).toEqual(user);

    await app.sql('UPDATE users SET disabled_at = now() WHERE id = $1', [user.id]);
    const disabled = app.browser();
    expect(await pass(disabled, { claims })).toBe(failed());
    await signedOut(disabled);
  });

  it('cleans the name, which goes inside e-mails', async () => {
    const browser = app.browser();
    await pass(browser, { claims: { ...who('nome'), name: 'Ana <b>\r\nhttp::////example.com' } });
    const { name } = (await meOf(browser)).user;
    expect(name).not.toMatch(/[\p{Cc}<>]|:\/\//u);
    expect(name).toContain('Ana');
  });

  it('works only in the browser that started it', async () => {
    const attacker = app.browser();
    const { headers } = await start(attacker);
    const link = sso.authorize(headers.location ?? '', { claims: who('atacante') });

    // Otherwise a link would put the victim inside the account of the attacker.
    const victim = app.browser();
    expect((await victim.get(link)).headers.location).toBe(failed());
    await start(victim);
    expect((await victim.get(link)).headers.location).toBe(failed());
    await signedOut(victim);
  });

  it('works once', async () => {
    const browser = app.browser();
    const { headers } = await start(browser);
    const link = sso.authorize(headers.location ?? '', { claims: who('uma-vez') });
    const thief = app.browser();
    for (const [name, value] of browser.cookies) thief.cookies.set(name, value);
    expect((await browser.get(link)).headers.location).toBe('/');

    const before = sso.exchanges();
    expect((await thief.get(link)).headers.location).toBe(failed());
    await signedOut(thief);
    // Refused by the API itself, without depending on the provider to refuse the code.
    expect(sso.exchanges()).toBe(before);
  });

  it.each<[string, Answer]>([
    ['the nonce of another sign-in', { claims: { nonce: 'another' } }],
    ['no nonce', { claims: { nonce: undefined } }],
    ['another issuer', { claims: { iss: 'https://evil.example.com' } }],
    ['another audience', { claims: { aud: 'another-client' } }],
    ['an expired id_token', { claims: { exp: Math.floor(Date.now() / 1000) - 600 } }],
    ['a signature of another key', { forged: true }],
    ['an answer of another provider', { callback: { iss: 'https://evil.example.com' } }],
  ])('refuses %s', async (_what, answer) => {
    const browser = app.browser();
    const claims = { ...who('recusada'), ...answer.claims };
    expect(await pass(browser, { ...answer, claims })).toBe(failed());
    await signedOut(browser);
    expect(await app.sql(`SELECT id FROM users WHERE email = 'recusada@example.com'`)).toEqual([]);
  });

  it.each<[string, Record<string, unknown>]>([
    ['is not verified', { email_verified: false }],
    ['is only said to be verified in a text', { email_verified: 'true' }],
    ['does not come', { email: undefined }],
  ])('creates no account when the e-mail %s', async (_what, claims) => {
    const browser = app.browser();
    const answer = { claims: { ...who('sem-email'), ...claims } };
    expect(await pass(browser, answer)).toBe(failed('provider_email_unverified'));
    await signedOut(browser);
  });

  it('asks for the second step of the account', async () => {
    const browser = app.browser();
    await pass(browser, { claims: who('duas-etapas') });
    const { code } = await enableMfa(app, browser);

    const other = app.browser();
    expect(await pass(other, { claims: who('duas-etapas') }, { returnTo: '/items' })).toBe(
      `/login?${new URLSearchParams({ step: 'mfa', returnTo: '/items' }).toString()}`,
    );
    await signedOut(other);
    expect(outcome(await other.post('/api/auth/mfa', { code: await code() }))).toBe('200');
    expect((await meOf(other)).user.email).toBe('duas-etapas@example.com');
  });

  it('never sends the person to another site', async () => {
    const browser = app.browser();
    for (const returnTo of [
      'https://evil.example.com',
      '//evil.example.com',
      '/\\evil.example.com',
    ]) {
      expect(await pass(browser, { claims: who('retorno') }, { returnTo })).toBe('/');
      expect(await pass(browser, { claims: who('retorno'), forged: true }, { returnTo })).toBe(
        failed(),
      );
    }
  });
});

describe('an address that already has an account', () => {
  it('does not open the account, until the person links it from inside with a recent proof', async () => {
    const { browser, id, email } = await member('Lia');
    const claims = who('lia-no-sso', email);
    const other = app.browser();
    expect(await pass(other, { claims })).toBe(failed('account_exists'));
    await signedOut(other);
    expect(await identitiesOf(browser)).toBe(0);

    const link = { purpose: 'link', returnTo: '/settings/security' };
    await age(id);
    expect(outcome(await start(browser, link))).toBe('403 reauthentication_required');
    expect(outcome(await browser.post('/api/auth/reauthenticate', { password: PASSWORD }))).toBe(
      '204',
    );
    expect(await pass(browser, { claims }, link)).toBe('/settings/security');
    expect(await identitiesOf(browser)).toBe(1);

    expect(await pass(other, { claims })).toBe('/');
    expect((await meOf(other)).user.id).toBe(id);
  });

  it.each<[string, string, Record<string, unknown>, string]>([
    ['links alone an address of Gmail', 'gabi@gmail.com', {}, '/'],
    [
      'links alone an address of a company in Google',
      'g@empresa.example',
      { hd: 'empresa.example' },
      '/',
    ],
    ['does not link another address', 'gui@example.com', {}, failed('account_exists')],
    [
      'does not link an address of Gmail that is not verified',
      'gil@gmail.com',
      { email_verified: false },
      failed('provider_email_unverified'),
    ],
  ])('through Google, %s', async (_what, email, claims, end) => {
    const owner = app.browser();
    const { id } = await signUp(app, owner, 'Dona', email);
    const browser = app.browser();
    expect(await pass(browser, { claims: { ...who(id, email), ...claims } }, {}, 'google')).toBe(
      end,
    );
    if (end === '/') expect((await meOf(browser)).user.id).toBe(id);
    else await signedOut(browser);
    expect(await identitiesOf(owner)).toBe(end === '/' ? 1 : 0);
  });

  it('is not opened by another provider that says to have an address of Gmail', async () => {
    await signUp(app, app.browser(), 'Dona', 'vitima@gmail.com');
    const claims = { ...who('falso', 'vitima@gmail.com'), hd: 'gmail.com' };
    expect(await pass(app.browser(), { claims })).toBe(failed('account_exists'));
  });
});

describe('a password reset', () => {
  it('takes out the external account of who arrived before the owner of the e-mail', async () => {
    const claims = who('invasor', 'dona@example.com');
    const attacker = app.browser();
    expect(await pass(attacker, { claims })).toBe('/');

    const owner = app.browser();
    await owner.post('/api/auth/password/forgot', { email: claims.email });
    const { code } = await app.lastEmail(claims.email, /trocar a senha/);
    await owner.post('/api/auth/password/reset', { code, password: PASSWORD });
    await owner.post('/api/auth/sign-in', { email: claims.email, password: PASSWORD });
    expect(await identitiesOf(owner)).toBe(0);
    expect((await app.lastEmail(claims.email, /Aviso de segurança/)).lines.join(' ')).toContain(
      'contas externas',
    );

    await signedOut(attacker);
    expect(await pass(attacker, { claims })).toBe(failed('account_exists'));
    await signedOut(attacker);
  });
});

describe('linking', () => {
  const link = { purpose: 'link', returnTo: '/settings/security' };

  it('tells the person how to undo it', async () => {
    const { browser, email } = await member('Lara');
    await pass(browser, { claims: who('lara-no-sso', email) }, link);
    const { lines } = await app.lastEmail(email, /Aviso de segurança/);
    expect(lines.join(' ')).toContain('remova a conta externa');
  });

  it('does not take the identity of somebody else', async () => {
    const theirs = app.browser();
    await pass(theirs, { claims: who('ocupada') });
    const { browser } = await member('Mara');
    expect(await pass(browser, { claims: who('ocupada') }, link)).toBe(
      '/settings/security?error=account_exists',
    );
    expect(await identitiesOf(browser)).toBe(0);
    expect(await identitiesOf(theirs)).toBe(1);
  });

  it('ends in the session that started it, and not from a page of another site', async () => {
    const nina = await member('Nina');
    const otto = await member('Otto');
    const { headers } = await start(nina.browser, link);
    // Somebody else signs in, in the same browser, before the return.
    for (const [name, value] of otto.browser.cookies) nina.browser.cookies.set(name, value);
    const back = await nina.browser.get(
      sso.authorize(headers.location ?? '', { claims: who('trocada') }),
    );
    expect(back.headers.location).toBe('/settings/security?error=provider_failed');
    expect(await identitiesOf(otto.browser)).toBe(0);

    const path = `/api/auth/provider/sso/start?purpose=link`;
    expect(outcome(await otto.browser.get(path, { 'Sec-Fetch-Site': 'cross-site' }))).toBe(
      '403 cross_site_request',
    );
    expect(outcome(await app.browser().get(path))).toBe('401 unauthenticated');
  });
});

describe('proving again who they are', () => {
  const again = { purpose: 'reauthenticate', returnTo: '/settings/security' };
  const refused = '/settings/security?error=provider_failed';
  const now = () => Math.floor(Date.now() / 1000);

  it('needs a sign-in made now in the provider, by the same person', async () => {
    const browser = app.browser();
    await pass(browser, { claims: who('de-novo') });
    await age((await meOf(browser)).user.id);
    const query = new URL((await start(browser, again)).headers.location ?? '').searchParams;
    expect([query.get('prompt'), query.get('max_age')]).toEqual(['login', '0']);

    for (const claims of [
      { ...who('de-novo'), auth_time: now() - 3600 },
      { ...who('de-novo'), auth_time: undefined },
      who('outra-pessoa'),
    ])
      expect(await pass(browser, { claims }, again)).toBe(refused);
    expect(await sensitive(browser)).toBe('403 reauthentication_required');

    expect(await pass(browser, { claims: who('de-novo') }, again)).toBe('/settings/security');
    expect(await sensitive(browser)).toBe('404 not_found');
  });

  it('is not enough when the account has a password or an authenticator', async () => {
    const withPassword = await member('Rosa');
    await pass(withPassword.browser, { claims: who('rosa-no-sso') }, { purpose: 'link' });
    const withTotp = app.browser();
    await pass(withTotp, { claims: who('com-totp') });
    await enableMfa(app, withTotp);
    for (const [browser, sub] of [
      [withPassword.browser, 'rosa-no-sso'],
      [withTotp, 'com-totp'],
    ] as const) {
      expect(await identitiesOf(browser)).toBe(1);
      await age((await meOf(browser)).user.id);
      expect(await pass(browser, { claims: who(sub) }, again)).toBe(refused);
      expect(await sensitive(browser)).toBe('403 reauthentication_required');
    }
  });
});
