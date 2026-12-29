import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import type { ConnectedApp, ConsentResult, MemberView, MeResponse } from '@app/shared';
import { base64url, exportJWK, SignJWT, UnsecuredJWT } from 'jose';
import * as oidc from 'openid-client';
import pg from 'pg';
import type { Response } from 'supertest';
import {
  type Browser,
  createTenant,
  createTestApp,
  enableMfa,
  PASSWORD,
  signUp,
  type TestApp,
  WEB_URL,
} from '../support/app.js';
import {
  createKey,
  OAuthClient,
  proofClaims,
  signProof,
  type Tokens,
} from '../support/oauth-client.js';

const ME = '/api/me';
const ITEMS = '/api/items';
const REDIRECT = 'https://client.example/callback';

let app: TestApp;
/** Owns the tenant of the applications. */
let ana: Browser;
let anaId: string;
let tenantId: string;
let publicApp: OAuthClient;
let confidentialApp: OAuthClient;

/** A new person, member of a tenant of somebody else. */
async function join(name: string, role: string, tenant = tenantId) {
  const browser = app.browser();
  const user = await signUp(app, browser, name, `${name.toLowerCase()}@example.com`);
  await app.sql(
    'INSERT INTO memberships (id, tenant_id, user_id, role) VALUES (gen_random_uuid(), $1, $2, $3)',
    [tenant, user.id, role],
  );
  return { browser, userId: user.id };
}

const refused = (error: string, status = 400) => ({ status, body: { error } });
const apiRefused = (code: string, status: number) => ({ status, body: { code } });

/** Neither the access token nor the refresh token does anything anymore. */
async function expectEnded(client: OAuthClient, tokens: Tokens): Promise<void> {
  const call = await client.call('get', ME, tokens.access_token);
  expect(call).toMatchObject(apiRefused('unauthenticated', 401));
  expect(call.headers['www-authenticate']).toContain('error="invalid_token"');
  expect(await client.refresh(tokens.refresh_token)).toMatchObject(refused('invalid_grant'));
}

const expectWorking = async (client: OAuthClient, tokens: Tokens) =>
  expect((await client.call('get', ME, tokens.access_token)).status).toBe(200);

beforeAll(async () => {
  app = await createTestApp();
  ana = app.browser();
  ({ id: anaId } = await signUp(app, ana, 'Ana', 'ana@example.com'));
  await createTenant(ana, 'Outra da Ana');
  tenantId = await createTenant(ana, 'Padaria');
  publicApp = await OAuthClient.register(app, ana, 'public');
  confidentialApp = await OAuthClient.register(app, ana, 'confidential');
});

afterAll(() => app?.close());

describe('the whole way', () => {
  it.each(['public', 'confidential'] as const)('of a %s application', async (kind) => {
    const client = kind === 'public' ? publicApp : confidentialApp;
    const pushed = await client.push();
    expect(pushed).toMatchObject({ status: 201, body: { expires_in: 90 } });

    const consent = await client.openConsent(ana);
    expect((await ana.get(consent)).body).toMatchObject({
      app: { name: 'Aplicativo de teste', redirectHost: 'client.example' },
      tenantName: 'Padaria',
      user: { email: 'ana@example.com' },
      scopes: client.registered.scopes.map((scope) => ({ scope })),
    });
    const decided = await ana.post(consent, { decision: 'allow' });
    const answer = new URL((decided.body as ConsentResult).redirectTo);
    expect(answer.origin + answer.pathname).toBe(REDIRECT);
    expect(answer.searchParams.get('state')).toBe('state-of-the-client');
    expect(answer.searchParams.get('iss')).toBe(WEB_URL);

    const exchanged = await client.exchange(answer.searchParams.get('code') ?? '');
    expect(exchanged).toMatchObject({
      status: 200,
      body: { token_type: 'DPoP', expires_in: 300, scope: client.registered.scopes.join(' ') },
    });
    expect(exchanged.headers['cache-control']).toBe('no-store');
    const first = exchanged.body as Tokens;

    // Only the tenant of the application, although the person has two.
    const me = await client.call('get', ME, first.access_token);
    expect(me).toMatchObject({ status: 200, body: { user: { id: anaId } } });
    expect((me.body as MeResponse).tenants.map(({ id }) => id)).toEqual([tenantId]);
    const title = `Do aplicativo ${kind}`;
    const created = await client.call('post', ITEMS, first.access_token, { title });
    expect(created).toMatchObject({ status: 201, body: { title } });

    const second = (await client.refresh(first.refresh_token)).body as Tokens;
    expect(second.refresh_token).not.toBe(first.refresh_token);
    const listed = await client.call('get', ITEMS, second.access_token);
    expect(listed.body).toContainEqual(created.body);

    expect((await client.post('revoke', { token: second.refresh_token })).status).toBe(200);
    await expectEnded(client, second);
  });

  it('goes through the login when nobody is signed in', async () => {
    const browser = app.browser();
    const { headers } = await browser.get(await publicApp.authorizePath());
    const login = new URL(headers.location ?? '');
    expect(login.origin + login.pathname).toBe(`${WEB_URL}/login`);
    const returnTo = new URL(login.searchParams.get('returnTo') ?? '', WEB_URL);
    expect(returnTo.pathname).toBe('/oauth/consent');
    const consent = `/api/oauth/consent/${returnTo.searchParams.get('request')}`;
    expect(await browser.get(consent)).toMatchObject(apiRefused('unauthenticated', 401));
    expect((await ana.get(consent)).status).toBe(200);
  });

  it('gives nothing to the application when the person denies', async () => {
    const consent = await publicApp.openConsent(ana);
    const { redirectTo } = (await ana.post(consent, { decision: 'deny' })).body as ConsentResult;
    expect(Object.fromEntries(new URL(redirectTo).searchParams)).toEqual({
      error: 'access_denied',
      state: 'state-of-the-client',
      iss: WEB_URL,
    });
    expect(await ana.post(consent, { decision: 'allow' })).toMatchObject(
      apiRefused('not_found', 404),
    );
  });

  it('returns to another port of the same computer, and keeps the query registered', async () => {
    const client = await OAuthClient.register(app, ana, 'public', {
      redirectUris: ['http://127.0.0.1/callback?from=app'],
    });
    const redirect_uri = 'http://127.0.0.1:51234/callback?from=app';
    const consent = await client.openConsent(ana, { redirect_uri });
    const { redirectTo } = (await ana.post(consent, { decision: 'allow' })).body as ConsentResult;
    expect(redirectTo.startsWith(`${redirect_uri}&code=`)).toBe(true);
    const code = new URL(redirectTo).searchParams.get('code') ?? '';
    expect((await client.exchange(code, { redirect_uri })).status).toBe(200);
  });
});

it.each(['public', 'confidential'] as const)(
  'works with openid-client, as a %s application of somebody else',
  async (kind) => {
    const { id, registered } = kind === 'public' ? publicApp : confidentialApp;
    // The only thing local: the public address reaches the API without the web server in between.
    const { port } = app.nest.getHttpServer().address() as AddressInfo;
    const viaLocalPort: oidc.CustomFetch = (url, options) =>
      fetch(url.replace(WEB_URL, `http://127.0.0.1:${port}`), options);
    const config = await oidc.discovery(
      new URL(WEB_URL),
      id,
      undefined,
      registered.clientSecret ? oidc.ClientSecretBasic(registered.clientSecret) : oidc.None(),
      {
        algorithm: 'oauth2',
        [oidc.customFetch]: viaLocalPort,
        execute: [oidc.allowInsecureRequests],
      },
    );
    const DPoP = oidc.getDPoPHandle(config, await oidc.randomDPoPKeyPair());
    const [verifier, state] = [oidc.randomPKCECodeVerifier(), oidc.randomState()];
    const url = await oidc.buildAuthorizationUrlWithPAR(
      config,
      {
        redirect_uri: REDIRECT,
        scope: 'profile:read items:read',
        code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
        code_challenge_method: 'S256',
        state,
      },
      { DPoP },
    );
    const { location } = (await ana.get(url.pathname + url.search)).headers;
    const handle = new URL(location ?? '').searchParams.get('request');
    const decided = await ana.post(`/api/oauth/consent/${handle}`, { decision: 'allow' });

    const first = await oidc.authorizationCodeGrant(
      config,
      new URL((decided.body as ConsentResult).redirectTo),
      { pkceCodeVerifier: verifier, expectedState: state },
      undefined,
      { DPoP },
    );
    const second = await oidc.refreshTokenGrant(config, first.refresh_token ?? '', undefined, {
      DPoP,
    });
    const call = () =>
      oidc.fetchProtectedResource(
        config,
        second.access_token,
        new URL(`${WEB_URL}${ME}`),
        'GET',
        undefined,
        undefined,
        { DPoP },
      );
    expect(await (await call()).json()).toMatchObject({ user: { id: anaId } });
    if (kind === 'confidential')
      expect(await oidc.tokenIntrospection(config, second.access_token)).toMatchObject({
        active: true,
        sub: anaId,
        scope: 'profile:read items:read',
      });
    await oidc.tokenRevocation(config, second.refresh_token ?? '');
    await expect(call()).rejects.toThrow(oidc.WWWAuthenticateChallengeError);
  },
);

describe('metadata', () => {
  const read = async (name: string) =>
    (await publicApp.send('get', `/.well-known/${name}`, {})).body as Record<string, string> & {
      dpop_signing_alg_values_supported: string[];
    };

  it('announces only addresses that exist', async () => {
    const metadata = await read('oauth-authorization-server');
    expect(metadata.issuer).toBe(WEB_URL);
    for (const name of ['pushed_authorization_request', 'token', 'revocation', 'introspection']) {
      const endpoint = new URL(metadata[`${name}_endpoint`] ?? '');
      expect(endpoint.origin).toBe(WEB_URL);
      const response = await publicApp.post(endpoint.pathname.replace('/api/oauth/', ''), {
        client_id: randomUUID(),
      });
      expect(response).toMatchObject(refused('invalid_client', 401));
    }
    const { pathname } = new URL(metadata.authorization_endpoint ?? '');
    expect((await ana.get(pathname)).status).toBe(303);
  });

  it('announces what the server requires and accepts', async () => {
    expect(await read('oauth-authorization-server')).toMatchObject({
      require_pushed_authorization_requests: true,
      authorization_response_iss_parameter_supported: true,
      response_types_supported: ['code'],
      response_modes_supported: ['query'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none', 'client_secret_basic'],
      revocation_endpoint_auth_methods_supported: ['none', 'client_secret_basic'],
      introspection_endpoint_auth_methods_supported: ['client_secret_basic'],
      scopes_supported: publicApp.registered.scopes,
    });
  });

  it('announces signature algorithms that really work', async () => {
    const { dpop_signing_alg_values_supported: algorithms } = await read(
      'oauth-authorization-server',
    );
    expect(algorithms).toContain('ES256');
    for (const alg of algorithms) {
      const DPoP = await signProof(proofClaims('post', '/api/oauth/par'), await createKey(alg));
      expect([alg, (await publicApp.push({}, { DPoP })).status]).toEqual([alg, 201]);
    }
  });

  it('is found from the refusal of the API', async () => {
    const response = await publicApp.send('get', ME, {});
    expect(response.status).toBe(401);
    const challenge = response.headers['www-authenticate'] ?? '';
    expect(challenge).toMatch(/^DPoP /);
    expect(challenge).not.toContain('error=');
    const address = /resource_metadata="([^"]+)"/.exec(challenge)?.[1] ?? '';
    expect(address.startsWith(WEB_URL)).toBe(true);
    expect((await publicApp.send('get', new URL(address).pathname, {})).body).toMatchObject({
      resource: WEB_URL,
      authorization_servers: [WEB_URL],
      bearer_methods_supported: [],
      dpop_bound_access_tokens_required: true,
    });
  });
});

describe.each(['par', 'token', 'revoke', 'introspect'])('every request to %s', (name) => {
  it('is refused without the right authentication of the application', async () => {
    const { id, clientSecret } = confidentialApp.registered;
    const basic = (user: string, secret: string) => ({
      Authorization: `Basic ${Buffer.from(`${user}:${secret}`).toString('base64')}`,
    });
    const attempts: [string, Promise<Response>][] = [
      ['unknown', publicApp.post(name, { client_id: randomUUID() })],
      ['not an id', publicApp.post(name, { client_id: "' OR 1=1" })],
      ['no secret', confidentialApp.post(name, { client_id: id }, { Authorization: undefined })],
      ['wrong secret', confidentialApp.post(name, {}, basic(id, 'wrong'))],
      [
        'secret in the body',
        confidentialApp.post(
          name,
          { client_id: id, client_secret: clientSecret ?? '' },
          { Authorization: undefined },
        ),
      ],
      ['two identities', confidentialApp.post(name, { client_id: publicApp.id })],
      ['a secret for a public one', publicApp.post(name, {}, basic(publicApp.id, 'any'))],
      ['another scheme', confidentialApp.post(name, {}, { Authorization: 'Bearer any' })],
    ];
    for (const [what, attempt] of attempts) {
      const response = await attempt;
      expect([what, response.status, (response.body as { error: string }).error]).toEqual([
        what,
        401,
        'invalid_client',
      ]);
      expect(response.headers['www-authenticate']).toMatch(/^Basic /);
    }
  });

  it('is refused with a parameter twice, or in JSON', async () => {
    const twice = new URLSearchParams([
      ['client_id', publicApp.id],
      ['token', 'one'],
      ['token', 'two'],
    ]);
    expect(await publicApp.post(name, twice)).toMatchObject(refused('invalid_request'));
    const json = { 'Content-Type': 'application/json' };
    expect(await publicApp.send('post', `/api/oauth/${name}`, json, {})).toMatchObject(
      refused('invalid_request'),
    );
  });
});

it('limits the requests of one address, in the format of the protocol', async () => {
  const client = await OAuthClient.register(app, ana, 'public');
  await app.sql("DELETE FROM rate_limits WHERE key LIKE 'oauth:ip:%'");
  expect((await client.push()).status).toBe(201);
  await app.sql("UPDATE rate_limits SET count = 300 WHERE key LIKE 'oauth:ip:%'");
  const response = await client.push();
  expect(response).toMatchObject(refused('temporarily_unavailable', 429));
  expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);
});

describe('PAR refuses', () => {
  it.each([
    ['no response_type', { response_type: undefined }, 'invalid_request'],
    ['the implicit flow', { response_type: 'token' }, 'unsupported_response_type'],
    ['an answer in the fragment', { response_mode: 'fragment' }, 'invalid_request'],
    ['no return address', { redirect_uri: undefined }, 'invalid_request'],
    ['a longer return address', { redirect_uri: `${REDIRECT}/other` }, 'invalid_request'],
    ['another query', { redirect_uri: `${REDIRECT}?a=1` }, 'invalid_request'],
    ['no PKCE', { code_challenge: undefined }, 'invalid_request'],
    [
      'PKCE without a method, which is plain',
      { code_challenge_method: undefined },
      'invalid_request',
    ],
    ['PKCE plain', { code_challenge_method: 'plain' }, 'invalid_request'],
    ['a request object', { request: 'a.b.c' }, 'invalid_request'],
    ['a request_uri', { request_uri: 'https://client.example/request' }, 'invalid_request'],
    ['no scope', { scope: undefined }, 'invalid_scope'],
    ['an unknown scope', { scope: 'items:read admin' }, 'invalid_scope'],
    ['another resource', { resource: 'https://other.example' }, 'invalid_target'],
    ['a huge state', { state: 'a'.repeat(513) }, 'invalid_request'],
    ['a state that the database cannot keep', { state: 'a\u0000b' }, 'invalid_request'],
    ['a dpop_jkt of another key', { dpop_jkt: 'a'.repeat(43) }, 'invalid_dpop_proof'],
  ])('%s', async (_what, change, error) => {
    expect(await publicApp.push(change)).toMatchObject(refused(error));
  });

  it('a scope that the application did not register', async () => {
    const client = await OAuthClient.register(app, ana, 'public', { scopes: ['items:read'] });
    expect(await client.push({ scope: 'items:read items:write' })).toMatchObject(
      refused('invalid_scope'),
    );
  });
});

describe('authorize', () => {
  const handleOf = ({ headers }: Response) =>
    new URL(headers.location ?? '').searchParams.get('request');

  it('opens a request_uri once, even with two at the same time', async () => {
    const path = await publicApp.authorizePath();
    const handles = (await Promise.all([ana.get(path), ana.get(path)])).map(handleOf);
    expect(handles.filter((handle) => handle === 'invalid')).toHaveLength(1);
    expect(handleOf(await ana.get(path))).toBe('invalid');
  });

  it('refuses a request that is not of the application, expired, repeated or not pushed', async () => {
    const path = await publicApp.authorizePath();
    const expired = await confidentialApp.authorizePath();
    await app.sql(
      "UPDATE oauth_requests SET expires_at = now() - interval '1 second' WHERE client_id = $1",
      [confidentialApp.id],
    );
    const plain = new URLSearchParams({
      client_id: publicApp.id,
      response_type: 'code',
      redirect_uri: REDIRECT,
    });
    const attempts = [
      path.replace(publicApp.id, confidentialApp.id),
      `${path}&client_id=${publicApp.id}`,
      expired,
      `/api/oauth/authorize?${plain.toString()}`,
    ];
    for (const attempt of attempts) {
      const response = await ana.get(attempt);
      // Always to the web: an address that was not checked never receives the browser.
      expect(response.headers.location).toBe(`${WEB_URL}/oauth/consent?request=invalid`);
    }
    expect(await ana.get('/api/oauth/consent/invalid')).toMatchObject(apiRefused('not_found', 404));
  });
});

describe('consent', () => {
  it('belongs to who opened it', async () => {
    const { browser: bia } = await join('Bia', 'member');
    const consent = await publicApp.openConsent(ana);
    expect(await bia.get(consent)).toMatchObject(apiRefused('not_found', 404));
    expect(await bia.post(consent, { decision: 'allow' })).toMatchObject(
      apiRefused('not_found', 404),
    );
    expect((await ana.get(consent)).status).toBe(200);
  });

  it('is only for who is in the organization of the application', async () => {
    const caio = app.browser();
    await signUp(app, caio, 'Caio', 'caio@example.com');
    await createTenant(caio, 'Do Caio');
    const consent = await publicApp.openConsent(caio);
    expect(await caio.get(consent)).toMatchObject(apiRefused('forbidden', 403));
    expect(await caio.post(consent, { decision: 'allow' })).toMatchObject(
      apiRefused('forbidden', 403),
    );
  });

  it('is decided once, even with two at the same time, and in time', async () => {
    const consent = await publicApp.openConsent(ana);
    const decide = () => ana.post(consent, { decision: 'allow' });
    const statuses = (await Promise.all([decide(), decide()])).map(({ status }) => status);
    expect(statuses.sort()).toEqual([200, 404]);

    const late = await publicApp.openConsent(ana);
    await app.sql(
      "UPDATE oauth_requests SET expires_at = now() - interval '1 second' WHERE client_id = $1",
      [publicApp.id],
    );
    expect(await ana.post(late, { decision: 'allow' })).toMatchObject(apiRefused('not_found', 404));
  });

  it('asks for a recent proof of identity to allow, not to deny', async () => {
    const { browser, userId } = await join('Marcos', 'member');
    const [allowed, denied] = [
      await publicApp.openConsent(browser),
      await publicApp.openConsent(browser),
    ];
    await app.sql(
      "UPDATE sessions SET authenticated_at = now() - interval '11 minutes' WHERE user_id = $1",
      [userId],
    );
    expect((await browser.get(allowed)).status).toBe(200);
    expect(await browser.post(allowed, { decision: 'allow' })).toMatchObject(
      apiRefused('reauthentication_required', 403),
    );
    expect((await browser.post(denied, { decision: 'deny' })).status).toBe(200);
    // The request waits for the person to confirm who they are.
    await browser.post('/api/auth/reauthenticate', { password: PASSWORD });
    expect((await browser.post(allowed, { decision: 'allow' })).status).toBe(200);
    const { lines } = await app.lastEmail('marcos@example.com', /Aviso de segurança/);
    expect(lines[0]).toContain('Aplicativo autorizado');
  });

  /** Allows with a copy of the cookies, and holds that decision half way until `action` ends. */
  async function decideDuring(browser: Browser, action: () => Promise<Response>) {
    const thief = app.browser();
    for (const [name, value] of browser.cookies) thief.cookies.set(name, value);
    const consent = await publicApp.openConsent(thief);
    const holder = new pg.Client({ connectionString: process.env.DATABASE_URL_AUTH });
    await holder.connect();
    try {
      await holder.query('BEGIN');
      await holder.query('SELECT id FROM oauth_requests FOR UPDATE');
      const decision = thief.post(consent, { decision: 'allow' });
      const waiting = () =>
        app.sql(
          "SELECT 1 FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'",
        );
      while (!(await waiting()).length) await sleep(10);
      expect((await action()).ok).toBe(true);
      await holder.query('COMMIT');
      return await decision;
    } finally {
      await holder.end();
    }
  }

  it.each(['reset', 'change'])(
    'does not outlive a password %s that happens meanwhile',
    async (kind) => {
      const name = `Nadia-${kind}`;
      const { browser, userId } = await join(name, 'member');
      const password = 'outra senha comprida de teste';
      const forgetful = app.browser();
      const email = `${name.toLowerCase()}@example.com`;
      await forgetful.post('/api/auth/password/forgot', { email });
      const { code } = await app.lastEmail(email, /trocar a senha/);
      const decided = await decideDuring(browser, () =>
        kind === 'reset'
          ? forgetful.post('/api/auth/password/reset', { code, password })
          : browser.post('/api/me/password', { password }),
      );
      expect(decided).toMatchObject(apiRefused('unauthenticated', 401));
      expect(await app.sql('SELECT id FROM oauth_grants WHERE user_id = $1', [userId])).toEqual([]);
    },
  );

  it('is not accepted from another site', async () => {
    const consent = await publicApp.openConsent(ana);
    const headers = { Origin: 'https://evil.example', 'Sec-Fetch-Site': 'cross-site' };
    expect(await ana.post(consent, { decision: 'allow' }, headers)).toMatchObject(
      apiRefused('cross_site_request', 403),
    );
  });
});

describe('exchange of the code', () => {
  it('refuses a request without what it needs, and the code still works after', async () => {
    const code = await publicApp.authorize(ana);
    const cases: [Record<string, string | undefined>, string][] = [
      [{ grant_type: undefined }, 'invalid_request'],
      [{ grant_type: 'client_credentials' }, 'unsupported_grant_type'],
      [{ grant_type: 'password' }, 'unsupported_grant_type'],
      [{ code_verifier: undefined }, 'invalid_request'],
      [{ redirect_uri: undefined }, 'invalid_request'],
      [{ resource: 'https://other.example' }, 'invalid_target'],
    ];
    for (const [change, error] of cases)
      expect(await publicApp.exchange(code, change)).toMatchObject(refused(error));
    expect(await publicApp.exchange(code, {}, { DPoP: undefined })).toMatchObject(
      refused('invalid_dpop_proof'),
    );
    expect((await publicApp.exchange(code)).status).toBe(200);
  });

  it.each([
    ['another verifier', { code_verifier: 'a'.repeat(43) }],
    ['another return address', { redirect_uri: `${REDIRECT}/other` }],
  ])('refuses %s, and uses up the code', async (_what, change) => {
    const code = await publicApp.authorize(ana);
    expect(await publicApp.exchange(code, change)).toMatchObject(refused('invalid_grant'));
    expect(await publicApp.exchange(code)).toMatchObject(refused('invalid_grant'));
  });

  it('refuses the key that is not the one of the request', async () => {
    const DPoP = await signProof(proofClaims('post', '/api/oauth/token'), await createKey());
    const byProof = await publicApp.authorize(ana);
    expect(await publicApp.exchange(byProof, {}, { DPoP })).toMatchObject(refused('invalid_grant'));

    const { jkt } = await createKey();
    const byName = await publicApp.authorize(ana, { dpop_jkt: jkt }, { DPoP: undefined });
    expect(await publicApp.exchange(byName)).toMatchObject(refused('invalid_grant'));
  });

  it('refuses a code after its time', async () => {
    const code = await publicApp.authorize(ana);
    const [row] = await app.sql<{ seconds: number }>(
      `UPDATE oauth_codes SET expires_at = now() - interval '1 second' WHERE consumed_at IS NULL
       RETURNING (SELECT extract(epoch FROM max(c.expires_at) - now())::int FROM oauth_codes c) AS seconds`,
    );
    expect(row?.seconds).toBeLessThanOrEqual(60);
    expect(await publicApp.exchange(code)).toMatchObject(refused('invalid_grant'));
  });

  it('gives nothing to another application, and does not spoil the code', async () => {
    const code = await publicApp.authorize(ana);
    const { verifier } = publicApp;
    expect(await confidentialApp.exchange(code, { code_verifier: verifier })).toMatchObject(
      refused('invalid_grant'),
    );
    expect((await publicApp.exchange(code)).status).toBe(200);
  });

  it('used twice, ends what the first one gave and tells the person', async () => {
    const code = await publicApp.authorize(ana);
    const tokens = (await publicApp.exchange(code)).body as Tokens;
    await expectWorking(publicApp, tokens);
    expect(await publicApp.exchange(code)).toMatchObject(refused('invalid_grant'));
    await expectEnded(publicApp, tokens);
    expect((await ana.get('/api/me/events')).body).toContainEqual(
      expect.objectContaining({ type: 'oauth_reuse_detected' }),
    );
  });

  it('used twice at the same time, leaves nobody with access', async () => {
    const code = await publicApp.authorize(ana);
    const answers = await Promise.all([1, 2, 3].map(() => publicApp.exchange(code)));
    const given = answers.filter(({ status }) => status === 200);
    expect(given.length).toBeLessThanOrEqual(1);
    for (const { body } of given) await expectEnded(publicApp, body as Tokens);
  });
});

describe('refresh', () => {
  it('used twice, ends the new tokens too', async () => {
    const first = await publicApp.connect(ana);
    const second = (await publicApp.refresh(first.refresh_token)).body as Tokens;
    await expectWorking(publicApp, second);
    expect(await publicApp.refresh(first.refresh_token)).toMatchObject(refused('invalid_grant'));
    await expectEnded(publicApp, second);
    await expectEnded(publicApp, first);
  });

  it('used twice at the same time, leaves nobody with access', async () => {
    const { refresh_token } = await publicApp.connect(ana);
    const answers = await Promise.all([1, 2, 3].map(() => publicApp.refresh(refresh_token)));
    const given = answers.filter(({ status }) => status === 200);
    expect(given.length).toBeLessThanOrEqual(1);
    for (const { body } of given) await expectEnded(publicApp, body as Tokens);
  });

  it('refuses another application, another key, no key and an access token, and nothing is lost', async () => {
    const tokens = await publicApp.connect(ana);
    const DPoP = await signProof(proofClaims('post', '/api/oauth/token'), await createKey());
    const token = tokens.refresh_token;
    expect(await confidentialApp.refresh(token)).toMatchObject(refused('invalid_grant'));
    expect(await publicApp.refresh(token, {}, { DPoP })).toMatchObject(refused('invalid_grant'));
    expect(await publicApp.refresh(token, {}, { DPoP: undefined })).toMatchObject(
      refused('invalid_dpop_proof'),
    );
    expect(await publicApp.refresh(tokens.access_token)).toMatchObject(refused('invalid_grant'));
    expect((await publicApp.refresh(token)).status).toBe(200);
  });

  it('may ask for less, never for more', async () => {
    const { refresh_token } = await publicApp.connect(ana, { scope: 'profile:read items:read' });
    expect(await publicApp.refresh(refresh_token, { scope: 'items:write' })).toMatchObject(
      refused('invalid_scope'),
    );
    const less = await publicApp.refresh(refresh_token, { scope: 'items:read' });
    const tokens = less.body as Tokens;
    expect(tokens.scope).toBe('items:read');
    expect(await publicApp.call('get', ME, tokens.access_token)).toMatchObject(
      apiRefused('insufficient_scope', 403),
    );
    expect((await publicApp.refresh(tokens.refresh_token)).body).toMatchObject({
      scope: 'profile:read items:read',
    });
  });

  it('ends with its own time and with the one of the authorization', async () => {
    const idle = await publicApp.connect(ana);
    await app.sql("UPDATE oauth_tokens SET expires_at = now() - interval '1 second'");
    await expectEnded(publicApp, idle);

    const old = await publicApp.connect(ana);
    await app.sql("UPDATE oauth_grants SET expires_at = now() + interval '1 minute'");
    const last = (await publicApp.refresh(old.refresh_token)).body as Tokens;
    expect(last.expires_in).toBeLessThanOrEqual(60);
    await app.sql("UPDATE oauth_grants SET expires_at = now() - interval '1 second'");
    await expectEnded(publicApp, last);
  });
});

describe('revoke', () => {
  it('of an access token ends only it', async () => {
    const tokens = await publicApp.connect(ana);
    expect((await publicApp.post('revoke', { token: tokens.access_token })).status).toBe(200);
    expect((await publicApp.call('get', ME, tokens.access_token)).status).toBe(401);
    expect((await publicApp.refresh(tokens.refresh_token)).status).toBe(200);
  });

  it('answers the same for a token of another application, which keeps working', async () => {
    const tokens = await publicApp.connect(ana);
    for (const token of [tokens.refresh_token, tokens.access_token, 'unknown'])
      expect(await confidentialApp.post('revoke', { token })).toMatchObject({
        status: 200,
        text: '',
      });
    await expectWorking(publicApp, tokens);
    expect(await publicApp.post('revoke', {})).toMatchObject(refused('invalid_request'));
  });
});

describe('introspect', () => {
  it('tells a confidential application about its own tokens, while they work', async () => {
    const introspect = async (token: string) =>
      (await confidentialApp.post('introspect', { token })).body as Record<string, unknown>;
    const tokens = await confidentialApp.connect(ana, { scope: 'items:read' });
    const { exp, iat, ...rest } = await introspect(tokens.access_token);
    expect(rest).toEqual({
      active: true,
      token_type: 'DPoP',
      client_id: confidentialApp.id,
      sub: anaId,
      scope: 'items:read',
      iss: WEB_URL,
      aud: WEB_URL,
      cnf: { jkt: confidentialApp.key.jkt },
    });
    expect(Number(exp) - Number(iat)).toBeGreaterThanOrEqual(299);
    expect(Number(exp) - Number(iat)).toBeLessThanOrEqual(301);

    const others = await publicApp.connect(ana);
    expect(await introspect(others.access_token)).toEqual({ active: false });
    expect(await introspect('unknown')).toEqual({ active: false });

    await confidentialApp.refresh(tokens.refresh_token);
    expect(await introspect(tokens.refresh_token)).toEqual({ active: false });
    await confidentialApp.post('revoke', { token: tokens.refresh_token });
    expect(await introspect(tokens.access_token)).toEqual({ active: false });
  });

  it('refuses a public application', async () => {
    const { access_token: token } = await publicApp.connect(ana);
    expect(await publicApp.post('introspect', { token })).toMatchObject(
      refused('invalid_client', 401),
    );
  });
});

describe('the API with a token', () => {
  let tokens: Tokens;
  beforeAll(async () => {
    tokens = await publicApp.connect(ana);
  });

  it('gives only what the scopes say', async () => {
    const { access_token: token } = await publicApp.connect(ana, { scope: 'items:read' });
    expect((await publicApp.call('get', ITEMS, token)).status).toBe(200);
    const attempts = [
      publicApp.call('post', ITEMS, token, { title: 'Sem permissão' }),
      publicApp.call('get', '/api/tenant/members', token),
      publicApp.call('get', ME, token),
    ];
    for (const attempt of attempts)
      expect(await attempt).toMatchObject(apiRefused('insufficient_scope', 403));
  });

  it.each([
    ['patch', ME, { name: 'Outro nome' }],
    ['get', '/api/me/security', undefined],
    ['get', '/api/me/sessions', undefined],
    ['get', '/api/me/apps', undefined],
    ['post', '/api/tenants', { name: 'Nova' }],
    ['get', '/api/tenant/apps', undefined],
    // With step-up.
    ['post', '/api/me/password', { password: 'outra senha bem comprida' }],
    ['post', '/api/me/mfa/totp', undefined],
    ['patch', '/api/tenant', { name: 'Tomada' }],
    ['post', '/api/tenant/invitations', { email: 'x@example.com', role: 'owner' }],
  ] as const)('does not open %s %s, even with every scope', async (method, path, body) => {
    expect(await publicApp.call(method, path, tokens.access_token, body)).toMatchObject(
      apiRefused('insufficient_scope', 403),
    );
  });

  it('refuses the token without its proof, or in the place of another', async () => {
    const { Authorization, DPoP } = await publicApp.credentials('get', ME, tokens.access_token);
    const attempts: Record<string, string>[] = [
      { Authorization },
      { Authorization: Authorization.replace('DPoP', 'Bearer') },
      { Authorization: Authorization.replace('DPoP', 'Bearer'), DPoP },
      await publicApp.credentials('get', ME, tokens.refresh_token),
      await publicApp.credentials('get', ME, 'a'.repeat(43)),
    ];
    for (const headers of attempts) {
      const response = await publicApp.send('get', ME, headers);
      expect(response).toMatchObject(apiRefused('unauthenticated', 401));
      expect(response.headers['www-authenticate']).toMatch(/^DPoP /);
    }
  });

  const claims = () => proofClaims('get', ME, tokens.access_token);
  const ago = (seconds: number) => Math.floor(Date.now() / 1000) - seconds;
  const header = { typ: 'dpop+jwt', alg: 'ES256' };
  const proofs: [string, () => Promise<string>][] = [
    ['without ath', () => signProof({ ...claims(), ath: undefined }, publicApp.key)],
    [
      'of another token',
      () => signProof(proofClaims('get', ME, tokens.refresh_token), publicApp.key),
    ],
    ['of another method', () => signProof({ ...claims(), htm: 'POST' }, publicApp.key)],
    ['of another path', () => signProof({ ...claims(), htu: `${WEB_URL}${ITEMS}` }, publicApp.key)],
    [
      'of another server',
      () => signProof({ ...claims(), htu: `https://evil.example${ME}` }, publicApp.key),
    ],
    ['too old', () => signProof({ ...claims(), iat: ago(65) }, publicApp.key)],
    ['of the future', () => signProof({ ...claims(), iat: ago(-60) }, publicApp.key)],
    ['without jti', () => signProof({ ...claims(), jti: undefined }, publicApp.key)],
    [
      'with the private key inside',
      async () => {
        const jwk = await exportJWK(publicApp.key.privateKey);
        return signProof(claims(), { ...publicApp.key, jwk });
      },
    ],
    [
      'signed by a key that is not the one inside',
      async () => {
        const { privateKey } = await createKey();
        return signProof(claims(), { ...publicApp.key, privateKey });
      },
    ],
    [
      'of another type of JWT',
      () =>
        new SignJWT(claims())
          .setProtectedHeader({ alg: 'ES256', typ: 'JWT', jwk: publicApp.key.jwk })
          .sign(publicApp.key.privateKey),
    ],
    ['without a signature', () => Promise.resolve(new UnsecuredJWT(claims()).encode())],
    [
      'with alg none',
      () => {
        const part = (value: object) => base64url.encode(JSON.stringify(value));
        const { jwk } = publicApp.key;
        return Promise.resolve(`${part({ ...header, alg: 'none', jwk })}.${part(claims())}.AAAA`);
      },
    ],
    [
      'with HS256 and the public key as the secret',
      () => {
        const { jwk } = publicApp.key;
        return new SignJWT(claims())
          .setProtectedHeader({ ...header, alg: 'HS256', jwk })
          .sign(new TextEncoder().encode(JSON.stringify(jwk).padEnd(32)));
      },
    ],
    [
      'with HS256 and the secret inside',
      () => {
        const secret = new Uint8Array(32).fill(7);
        const jwk = { kty: 'oct', k: base64url.encode(secret) };
        return new SignJWT(claims())
          .setProtectedHeader({ ...header, alg: 'HS256', jwk })
          .sign(secret);
      },
    ],
  ];
  it.each(proofs)('refuses a proof %s', async (_what, proof) => {
    const Authorization = `DPoP ${tokens.access_token}`;
    const response = await publicApp.send('get', ME, { Authorization, DPoP: await proof() });
    expect(response).toMatchObject(apiRefused('unauthenticated', 401));
    expect(response.headers['www-authenticate']).toContain('error="invalid_dpop_proof"');
  });

  it('refuses a good proof of the key of somebody else', async () => {
    const response = await publicApp.send('get', ME, {
      Authorization: `DPoP ${tokens.access_token}`,
      DPoP: await signProof(claims(), await createKey()),
    });
    expect(response).toMatchObject(apiRefused('unauthenticated', 401));
    expect(response.headers['www-authenticate']).toContain('error="invalid_token"');
  });

  it('accepts a proof once, even with several at the same time', async () => {
    const headers = await publicApp.credentials('get', ME, tokens.access_token);
    const answers = await Promise.all([1, 2, 3, 4].map(() => publicApp.send('get', ME, headers)));
    expect(answers.map(({ status }) => status).sort()).toEqual([200, 401, 401, 401]);
    expect((await publicApp.send('get', ME, headers)).status).toBe(401);
  });

  it('ignores the cookies of a request with an Authorization header', async () => {
    const { browser, userId } = await join('Davi', 'member');
    // The session of Davi with the token of Ana: the token says who it is.
    const headers = await publicApp.credentials('get', ME, tokens.access_token);
    expect((await browser.get(ME, headers)).body).toMatchObject({ user: { id: anaId } });
    expect(await browser.get(ME, headers)).toMatchObject(apiRefused('unauthenticated', 401));
    expect((await browser.get(ME)).body).toMatchObject({ user: { id: userId } });
    // Neither does the session lend the application a route that is closed to it.
    const closed = await publicApp.credentials('get', '/api/me/security', tokens.access_token);
    expect(await ana.get('/api/me/security', closed)).toMatchObject(
      apiRefused('insufficient_scope', 403),
    );
  });
});

describe('takes effect at once', () => {
  it('when the person leaves the organization', async () => {
    const { browser, userId } = await join('Elisa', 'member');
    const tokens = await publicApp.connect(browser);
    const code = await publicApp.authorize(browser);
    const members = (await ana.get('/api/tenant/members')).body as MemberView[];
    const { id } = members.find(({ user }) => user.id === userId) ?? {};
    expect((await ana.delete(`/api/tenant/members/${id}`)).status).toBe(204);
    await expectEnded(publicApp, tokens);
    expect(await publicApp.exchange(code)).toMatchObject(refused('invalid_grant'));
  });

  it('when the membership ends without the authorization being revoked', async () => {
    const { browser, userId } = await join('Fabio', 'member');
    const tokens = await confidentialApp.connect(browser);
    await app.sql('DELETE FROM memberships WHERE user_id = $1', [userId]);
    const { access_token: token, refresh_token } = tokens;
    const response = await confidentialApp.call('get', ITEMS, token);
    expect(response).toMatchObject(apiRefused('unauthenticated', 401));
    expect(response.headers['www-authenticate']).toContain('error="invalid_token"');
    expect((await confidentialApp.post('introspect', { token })).body).toEqual({ active: false });
    expect(await confidentialApp.refresh(refresh_token)).toMatchObject(refused('invalid_grant'));
  });

  it('when the person is disabled', async () => {
    const { browser, userId } = await join('Gabriela', 'member');
    const tokens = await publicApp.connect(browser);
    const code = await publicApp.authorize(browser);
    await app.sql('UPDATE users SET disabled_at = now() WHERE id = $1', [userId]);
    await expectEnded(publicApp, tokens);
    expect(await publicApp.exchange(code)).toMatchObject(refused('invalid_grant'));
  });

  it('when the role is lowered', async () => {
    const { browser, userId } = await join('Hugo', 'admin');
    const { access_token } = await publicApp.connect(browser);
    const membersAs = async () => {
      const response = await publicApp.call('get', '/api/tenant/members', access_token);
      return (response.body as MemberView[]).some(({ canRemove, you }) => canRemove && !you);
    };
    await join('Iris', 'member');
    expect(await membersAs()).toBe(true);
    const members = (await ana.get('/api/tenant/members')).body as MemberView[];
    const { id } = members.find(({ user }) => user.id === userId) ?? {};
    expect((await ana.patch(`/api/tenant/members/${id}`, { role: 'member' })).status).toBe(200);
    expect(await membersAs()).toBe(false);
    expect((await publicApp.call('get', ME, access_token)).body).toMatchObject({
      tenant: { role: 'member' },
      permissions: { canManageMembers: false, assignableRoles: [] },
    });
  });

  it('when the organization starts to require two steps', async () => {
    const julia = app.browser();
    await signUp(app, julia, 'Julia', 'julia@example.com');
    const tenant = await createTenant(julia, 'Cofre');
    const client = await OAuthClient.register(app, julia, 'public');
    const { browser: karen } = await join('Karen', 'member', tenant);
    const tokens = await client.connect(karen);
    const waiting = await client.openConsent(karen);
    await enableMfa(app, julia);
    expect((await julia.patch('/api/tenant', { requireMfa: true })).status).toBe(200);

    await expectEnded(client, tokens);
    expect(await karen.post(waiting, { decision: 'allow' })).toMatchObject(
      apiRefused('mfa_required', 403),
    );
    await expectWorking(client, await client.connect(julia));
  });

  it('when the organization requires two steps, even if the revocation fails', async () => {
    const otto = app.browser();
    await signUp(app, otto, 'Otto', 'otto@example.com');
    const tenant = await createTenant(otto, 'Cofre do Otto');
    const client = await OAuthClient.register(app, otto, 'confidential');
    const { browser: paula } = await join('Paula', 'member', tenant);
    const tokens = await client.connect(paula);
    const code = await client.authorize(paula);
    await enableMfa(app, otto);

    await app.sql('REVOKE UPDATE ON oauth_grants FROM app_auth');
    const require = () => otto.patch('/api/tenant', { requireMfa: true });
    expect((await require()).status).toBe(500);
    await app.sql('GRANT UPDATE ON oauth_grants TO app_auth');
    expect((await require()).status).toBe(200);

    expect((await client.post('introspect', { token: tokens.access_token })).body).toEqual({
      active: false,
    });
    expect(await client.exchange(code)).toMatchObject(refused('invalid_grant'));
    await expectEnded(client, tokens);
  });

  it('when who authorized it turns two steps off in an organization that requires them', async () => {
    const vera = app.browser();
    await signUp(app, vera, 'Vera', 'vera@example.com');
    await createTenant(vera, 'Cofre da Vera');
    await enableMfa(app, vera);
    expect((await vera.patch('/api/tenant', { requireMfa: true })).status).toBe(200);
    const client = await OAuthClient.register(app, vera, 'public');
    const tokens = await client.connect(vera);
    expect((await client.call('get', ME, tokens.access_token)).status).toBe(200);
    expect((await vera.delete('/api/me/mfa/totp')).status).toBe(204);
    await expectEnded(client, tokens);
  });

  it('when the person changes the password', async () => {
    const { browser } = await join('Rita', 'member');
    const tokens = await publicApp.connect(browser);
    const password = 'outra senha comprida de teste';
    expect((await browser.post('/api/me/password', { password })).status).toBe(204);
    await expectEnded(publicApp, tokens);
    expect((await browser.get('/api/me/apps')).body).toEqual([]);
  });

  it('when the application is deleted', async () => {
    const client = await OAuthClient.register(app, ana, 'public');
    const tokens = await client.connect(ana);
    const waiting = await client.openConsent(ana);
    expect((await ana.delete(`/api/tenant/apps/${client.id}`)).status).toBe(204);
    expect((await client.call('get', ME, tokens.access_token)).status).toBe(401);
    expect(await client.refresh(tokens.refresh_token)).toMatchObject(
      refused('invalid_client', 401),
    );
    expect(await ana.post(waiting, { decision: 'allow' })).toMatchObject(
      apiRefused('not_found', 404),
    );
  });

  it('when the person revokes it, and only that person may', async () => {
    const { browser } = await join('Lia', 'member');
    const tokens = await publicApp.connect(browser);
    const listed = (await browser.get('/api/me/apps')).body as ConnectedApp[];
    expect(listed).toMatchObject([{ name: 'Aplicativo de teste', tenantName: 'Padaria' }]);
    const path = `/api/me/apps/${listed[0]?.id}`;
    expect(await ana.delete(path)).toMatchObject(apiRefused('not_found', 404));
    await expectWorking(publicApp, tokens);

    expect((await browser.delete(path)).status).toBe(204);
    await expectEnded(publicApp, tokens);
    expect((await browser.get('/api/me/apps')).body).toEqual([]);
  });
});
