import { readFile } from 'node:fs/promises';
import request, { type Response } from 'supertest';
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

const NEW_PASSWORD = 'outra senha comprida de teste';
const WRONG_RECOVERY_CODE = 'AAAA-AAAA-AAAA';

/** Such as "200 signed_in" or "400 invalid_code". */
function outcome({ status, body }: Response): string {
  const { next, code } = (body ?? {}) as { next?: string; code?: string };
  return [status, next ?? code].filter(Boolean).join(' ');
}
const count = (responses: Response[], expected: string) =>
  responses.filter((response) => outcome(response) === expected).length;
/** `times` requests at the same time. */
const together = (times: number, send: () => Promise<Response>) =>
  Promise.all(Array.from({ length: times }, send));
const otherThan = (code: string) => (code === '000000' ? '111111' : '000000');

const tokenOf = (browser: Browser) => browser.cookies.get('app-session') ?? '';
const signIn = (browser: Browser, email: string, password = PASSWORD) =>
  browser.post('/api/auth/sign-in', { email, password });

let app: TestApp;

/** A browser that holds these cookies: the same person, or who stole them. */
function browserWith(cookies: Iterable<[string, string]>): Browser {
  const browser = app.browser();
  for (const [name, value] of cookies) browser.cookies.set(name, value);
  return browser;
}

/** A person with an account, in a browser of their own. */
async function person(name: string) {
  const email = `${name}@example.com`;
  const browser = app.browser();
  const { id } = await signUp(app, browser, name, email);
  return { id, email, browser };
}

async function forgot(browser: Browser, email: string): Promise<string> {
  expect(outcome(await browser.post('/api/auth/password/forgot', { email }))).toBe(
    '200 reset_code',
  );
  return (await app.lastEmail(email, /trocar a senha/)).code ?? '';
}

async function countOf(table: 'users' | 'sessions', where: string, value: string) {
  const [row] = await app.sql<{ total: number }>(
    `SELECT count(*)::int AS total FROM ${table} WHERE ${where} = $1`,
    [value],
  );
  return row?.total;
}

beforeAll(async () => {
  app = await createTestApp();
});
afterAll(() => app?.close());

describe('sign-up', () => {
  const start = (browser: Browser, email: string, name = 'Pessoa') =>
    browser.post('/api/auth/sign-up', { name, email, password: PASSWORD });
  const confirm = (browser: Browser, code: string) =>
    browser.post('/api/auth/sign-up/confirm', { code });

  it('creates the account only after the code, and signs in', async () => {
    const browser = app.browser();
    const email = 'nova@example.com';
    expect(outcome(await start(browser, email))).toBe('200 confirm_email');
    const { code = '' } = await app.lastEmail(email);
    expect(await countOf('users', 'email', email)).toBe(0);
    expect((await browser.get('/api/me')).status).toBe(401);

    expect(outcome(await confirm(browser, code))).toBe('200 signed_in');
    expect((await browser.get('/api/me')).body).toMatchObject({ user: { email }, tenant: null });
  });

  it('accepts five attempts, even in parallel, and then not even the right code', async () => {
    const browser = app.browser();
    const email = 'cinco@example.com';
    await start(browser, email);
    const { code = '' } = await app.lastEmail(email);
    const guesses = await together(12, () => confirm(browser, otherThan(code)));
    expect(count(guesses, '400 invalid_code')).toBe(5);
    expect(count(guesses, '400 flow_expired')).toBe(7);
    expect(outcome(await confirm(browser, code))).toBe('400 flow_expired');
    expect(await countOf('users', 'email', email)).toBe(0);
  });

  it('refuses the right code in another browser, and after ten minutes', async () => {
    const browser = app.browser();
    const email = 'tarde@example.com';
    await start(browser, email);
    const { code = '' } = await app.lastEmail(email);
    expect(outcome(await confirm(app.browser(), code))).toBe('400 flow_expired');
    const [flow] = await app.sql<{ minutes: number }>(
      `UPDATE auth_flows f SET expires_at = now() FROM auth_flows old
        WHERE f.id = old.id AND f.kind = 'sign_up' AND f.consumed_at IS NULL
          AND f.id = (SELECT id FROM auth_flows ORDER BY created_at DESC LIMIT 1)
        RETURNING round(extract(epoch FROM old.expires_at - old.created_at) / 60)::int AS minutes`,
    );
    expect(flow?.minutes).toBe(10);
    expect(outcome(await confirm(browser, code))).toBe('400 flow_expired');
    expect(await countOf('users', 'email', email)).toBe(0);
  });

  it('answers the same for a taken e-mail, and tells only who reads the inbox', async () => {
    const { email } = await person('ocupada');
    const [free, taken] = [app.browser(), app.browser()];
    const answers = [
      await start(free, 'livre@example.com'),
      await start(taken, 'OCUPADA@example.com', 'Intruso'),
    ].map((response) => ({
      status: response.status,
      body: response.body as unknown,
      cookies: response.get('Set-Cookie')?.map((cookie) => cookie.replace(/=[^;]+/g, '')),
      headers: Object.keys(response.headers as object),
    }));
    expect(answers[1]).toEqual(answers[0]);

    const notice = await app.lastEmail(email);
    expect(notice.subject).toContain('já tem conta');
    expect(JSON.stringify(notice)).not.toMatch(/\b\d{6}\b/);
    expect(outcome(await confirm(taken, '123456'))).toBe('400 invalid_code');
    expect(outcome(await signIn(app.browser(), email))).toBe('200 signed_in');
  });

  it('creates one account and one session from confirmations at the same time', async () => {
    const [one, two] = [app.browser(), app.browser()];
    const email = 'paralela@example.com';
    await start(one, email);
    const { code: first = '' } = await app.lastEmail(email);
    await start(two, email);
    const { code: second = '' } = await app.lastEmail(email);
    const answers = await Promise.all([
      confirm(one, first),
      confirm(one, first),
      confirm(two, second),
      confirm(two, second),
    ]);
    expect(count(answers, '200 signed_in')).toBe(1);
    expect(count(answers, '400 flow_expired')).toBe(3);
    const [user] = await app.sql<{ id: string }>('SELECT id FROM users WHERE email = $1', [email]);
    expect(await countOf('sessions', 'user_id', user?.id ?? '')).toBe(1);
  });
});

describe('sign-in', () => {
  it('gives the same answer whatever is wrong', async () => {
    const known = await person('conhecida');
    const withoutPassword = await person('semsenha');
    await app.sql('DELETE FROM password_credentials WHERE user_id = $1', [withoutPassword.id]);
    const disabled = await person('desativada');
    await app.sql('UPDATE users SET disabled_at = now() WHERE id = $1', [disabled.id]);

    const wrong = await signIn(app.browser(), known.email, 'uma senha errada');
    expect(outcome(wrong)).toBe('401 invalid_credentials');
    for (const email of ['ninguem@example.com', withoutPassword.email, disabled.email]) {
      const answer = await signIn(app.browser(), email);
      expect([answer.status, answer.body]).toEqual([wrong.status, wrong.body]);
      expect(Object.keys(answer.headers as object)).toEqual(Object.keys(wrong.headers as object));
    }
  });

  it('stops the guesses of one address against one e-mail, and only those', async () => {
    const { email } = await person('alvo');
    const attacker = app.browser();
    const guesses = await together(12, () => signIn(attacker, email, 'um palpite'));
    expect(count(guesses, '401 invalid_credentials')).toBe(8);
    expect(count(guesses, '429 too_many_requests')).toBe(4);

    const refused = await signIn(attacker, email);
    expect(outcome(refused)).toBe('429 too_many_requests');
    const wait = Number(refused.get('Retry-After'));
    expect(wait).toBeGreaterThan(14 * 60);
    expect(wait).toBeLessThanOrEqual(15 * 60);
    expect(outcome(await signIn(app.browser(), email))).toBe('200 signed_in');
  });

  it('takes a password however the keyboard writes its accents', async () => {
    const { email, browser } = await person('acentuada');
    // 70 characters, or 140 when each accent comes apart.
    const composed = 'ã'.repeat(70);
    const apart = composed.normalize('NFD');
    expect((await browser.post('/api/me/password', { password: apart })).status).toBe(204);
    for (const password of [apart, composed])
      expect(outcome(await signIn(app.browser(), email, password))).toBe('200 signed_in');
    expect(outcome(await signIn(app.browser(), email, 'a'.repeat(129)))).toBe(
      '400 validation_failed',
    );
  });

  it('counts a whole IPv6 network as one address', async () => {
    const browser = app.browser();
    const answers: string[] = [];
    for (let host = 1; host <= 9; host += 1)
      answers.push(
        outcome(
          await browser.post(
            '/api/auth/sign-in',
            { email: 'ipv6@example.com', password: 'um palpite' },
            { 'X-Forwarded-For': `2001:db8:1:2::${host}` },
          ),
        ),
      );
    expect(answers.at(7)).toBe('401 invalid_credentials');
    expect(answers.at(8)).toBe('429 too_many_requests');
  });

  it('gives a new token each time and ends the one the browser had', async () => {
    const { email, browser } = await person('repetida');
    const other = app.browser();
    await signIn(other, email);
    const before = tokenOf(browser);
    await signIn(browser, email);
    expect(tokenOf(browser)).not.toBe(before);
    expect((await browser.get('/api/me')).status).toBe(200);
    expect((await browserWith([['app-session', before]]).get('/api/me')).status).toBe(401);
    expect((await other.get('/api/me')).status).toBe(200);
  });

  it('signs out in the server too, not only in the browser', async () => {
    const { browser } = await person('saindo');
    const before = tokenOf(browser);
    expect((await browser.post('/api/auth/sign-out')).status).toBe(204);
    expect(browser.cookies.size).toBe(0);
    expect((await browserWith([['app-session', before]]).get('/api/me')).status).toBe(401);
  });
});

describe('second step', () => {
  const second = (browser: Browser, code: string) => browser.post('/api/auth/mfa', { code });

  /** A browser that already gave the password. */
  async function halfWay(email: string): Promise<Browser> {
    const browser = app.browser();
    expect(outcome(await signIn(browser, email))).toBe('200 mfa');
    return browser;
  }

  it('gives no session before it, and records both proofs after', async () => {
    const ana = await person('ana');
    const mfa = await enableMfa(app, ana.browser);
    const sessions = await countOf('sessions', 'user_id', ana.id);
    const browser = await halfWay(ana.email);
    expect(tokenOf(browser)).toBe('');
    expect(await countOf('sessions', 'user_id', ana.id)).toBe(sessions);
    expect((await browser.get('/api/me')).status).toBe(401);

    expect(outcome(await second(browser, await mfa.code()))).toBe('200 signed_in');
    const [session] = await app.sql<{ methods: string[] }>(
      'SELECT methods FROM sessions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1',
      [ana.id],
    );
    expect(session?.methods).toEqual(['pwd', 'otp']);
  });

  it('accepts each code once, even in two sign-ins at the same time', async () => {
    const { email, browser } = await person('bia');
    const mfa = await enableMfa(app, browser);
    const [recovery = ''] = mfa.recoveryCodes;
    // The recovery code goes the way a person may type it.
    for (const code of [await mfa.code(), recovery.toLowerCase().replaceAll('-', ' ')]) {
      const [one, two] = [await halfWay(email), await halfWay(email)];
      const answers = await Promise.all([second(one, code), second(two, code)]);
      expect(answers.map(outcome).sort()).toEqual(['200 signed_in', '400 invalid_code']);
      expect(outcome(await second(await halfWay(email), code))).toBe('400 invalid_code');
    }
    expect((await browser.get('/api/me/security')).body).toMatchObject({
      mfa: { enabled: true, recoveryCodesLeft: 9 },
    });
  });

  it('accepts five attempts per sign-in and ten per person', async () => {
    const { email, browser } = await person('caio');
    const mfa = await enableMfa(app, browser);
    for (let round = 0; round < 2; round += 1) {
      const attacker = await halfWay(email);
      const guesses = await together(7, () => second(attacker, WRONG_RECOVERY_CODE));
      expect(count(guesses, '400 invalid_code')).toBe(5);
      expect(outcome(await second(attacker, await mfa.code()))).toBe('400 flow_expired');
    }
    const refused = await second(await halfWay(email), await mfa.code());
    expect(outcome(refused)).toBe('429 too_many_requests');
    expect(Number(refused.get('Retry-After'))).toBeGreaterThan(14 * 60);
  });

  it('refuses who was disabled between the two steps', async () => {
    const { id, email, browser } = await person('davi');
    const mfa = await enableMfa(app, browser);
    const waiting = await halfWay(email);
    await app.sql('UPDATE users SET disabled_at = now() WHERE id = $1', [id]);
    expect(outcome(await second(waiting, await mfa.code()))).toBe('400 flow_expired');
    expect(tokenOf(waiting)).toBe('');
  });
});

describe('password reset', () => {
  const reset = (browser: Browser, code: string, password = NEW_PASSWORD) =>
    browser.post('/api/auth/password/reset', { code, password });

  it('takes out every session, application and half-way sign-in, and keeps the second step', async () => {
    const eva = await person('eva');
    const tenantId = await createTenant(eva.browser, 'Eva Ltda');
    const mfa = await enableMfa(app, eva.browser);
    await app.sql(
      `WITH client AS (
         INSERT INTO oauth_clients (id, owner_tenant_id, name, auth_method, redirect_uris, scopes)
         VALUES (gen_random_uuid(), $1, 'App', 'none', '{}', '{}') RETURNING id)
       INSERT INTO oauth_grants (id, client_id, user_id, granted_tenant_id, scopes, expires_at)
       SELECT gen_random_uuid(), id, $2, $1, '{}', now() + interval '1 day' FROM client`,
      [tenantId, eva.id],
    );
    const waiting = app.browser();
    await signIn(waiting, eva.email);

    const browser = app.browser();
    const code = await forgot(browser, eva.email);
    expect(outcome(await reset(browser, code))).toBe('200 sign_in');
    expect((await browser.get('/api/me')).status).toBe(401);
    expect((await eva.browser.get('/api/me')).status).toBe(401);
    expect(await app.sql('SELECT revoked_reason FROM oauth_grants')).toEqual([
      { revoked_reason: 'password_reset' },
    ]);
    expect(outcome(await waiting.post('/api/auth/mfa', { code: await mfa.code() }))).toBe(
      '400 flow_expired',
    );
    expect(outcome(await signIn(browser, eva.email))).toBe('401 invalid_credentials');
    expect(outcome(await signIn(browser, eva.email, NEW_PASSWORD))).toBe('200 mfa');
    await app.lastEmail(eva.email, /Aviso de segurança/);
  });

  it('answers the same for an unknown e-mail, which receives nothing', async () => {
    const { email } = await person('fabio');
    const browser = app.browser();
    const unknown = await browser.post('/api/auth/password/forgot', { email: 'nao@example.com' });
    const known = await app.browser().post('/api/auth/password/forgot', { email });
    expect([unknown.status, unknown.body]).toEqual([known.status, known.body]);
    expect(outcome(await reset(browser, '123456'))).toBe('400 invalid_code');
    await app.lastEmail(email, /trocar a senha/);
    expect(await readFile(process.env.EMAIL_OUTBOX_FILE ?? '', 'utf8')).not.toContain('nao@');
  });

  it('keeps each code in its own flow', async () => {
    const victim = await person('gabi');
    const attacker = await person('hugo');
    const [own, against] = [app.browser(), app.browser()];
    const code = await forgot(own, attacker.email);
    const real = await forgot(against, victim.email);
    if (code !== real) expect(outcome(await reset(against, code))).toBe('400 invalid_code');
    // The cookie of a reset does not open the other steps, not even with its right code.
    for (const path of ['/api/auth/sign-up/confirm', '/api/auth/mfa'])
      expect(outcome(await against.post(path, { code: real }))).toBe('400 flow_expired');
    expect(outcome(await signIn(app.browser(), victim.email))).toBe('200 signed_in');
  });

  it('works once', async () => {
    const { email } = await person('igor');
    const browser = app.browser();
    const code = await forgot(browser, email);
    const copy = browserWith(browser.cookies);
    const answers = await Promise.all([reset(browser, code), reset(copy, code, PASSWORD)]);
    expect(answers.map(outcome).sort()).toEqual(['200 sign_in', '400 flow_expired']);
  });

  it('lets in who had used up the attempts of sign-in', async () => {
    const { email } = await person('joana');
    const browser = app.browser();
    await together(9, () => signIn(browser, email, 'nao lembro'));
    await reset(browser, await forgot(browser, email));
    expect(outcome(await signIn(browser, email, NEW_PASSWORD))).toBe('200 signed_in');
  });
});

describe('resend', () => {
  const resend = (browser: Browser) => browser.post('/api/auth/resend');
  /** As if the minute between two messages had passed. */
  const later = () => app.sql(`UPDATE auth_flows SET code_sent_at = now() - interval '1 minute'`);

  it('waits a minute, replaces the code and does not forgive the attempts', async () => {
    const { email } = await person('karina');
    const browser = app.browser();
    const first = await forgot(browser, email);
    const early = await resend(browser);
    expect(outcome(early)).toBe('429 too_many_requests');
    expect(early.get('Retry-After')).toBe('60');

    const reset = (code: string) =>
      browser.post('/api/auth/password/reset', { code, password: NEW_PASSWORD });
    for (let attempt = 0; attempt < 3; attempt += 1) await reset(otherThan(first));
    await later();
    expect((await resend(browser)).body).toEqual({ next: 'reset_code', resendAfter: 60 });
    const { code = '' } = await app.lastEmail(email, /trocar a senha/);
    if (first !== code) expect(outcome(await reset(first))).toBe('400 invalid_code');
    else await reset(otherThan(code));
    await reset(otherThan(code));
    expect(outcome(await reset(code))).toBe('400 flow_expired');
  });

  it('answers the same for a taken e-mail, and never sends it a code', async () => {
    const { email } = await person('lia');
    const [free, taken] = [app.browser(), app.browser()];
    const answers = [];
    for (const [browser, address] of [
      [free, 'livre2@example.com'],
      [taken, email],
    ] as const) {
      await browser.post('/api/auth/sign-up', { name: 'X', email: address, password: PASSWORD });
      await app.lastEmail(address);
      await later();
      const answer = await resend(browser);
      answers.push([answer.status, answer.body as unknown]);
    }
    expect(answers[1]).toEqual(answers[0]);
    expect((await app.lastEmail(email)).code).toBeUndefined();
    expect(outcome(await resend(app.browser()))).toBe('400 flow_expired');
  });

  it('stops filling an inbox, from any address', async () => {
    const email = 'inundada@example.com';
    const ask = () => app.browser().post('/api/auth/password/forgot', { email });
    const answers = await together(6, ask);
    expect(count(answers, '200 reset_code')).toBe(5);
    expect(count(answers, '429 too_many_requests')).toBe(1);
  });
});

describe('requests of another site (CSRF)', () => {
  let browser: Browser;
  let email: string;
  beforeAll(async () => {
    ({ browser, email } = await person('marta'));
  });

  it.each<[string, Record<string, string>]>([
    ['the Origin of another site', { Origin: 'https://evil.example' }],
    ['an opaque Origin', { Origin: 'null' }],
    ['Sec-Fetch-Site cross-site', { 'Sec-Fetch-Site': 'cross-site' }],
    ['Sec-Fetch-Site same-site (a subdomain)', { 'Sec-Fetch-Site': 'same-site' }],
    [
      'a right Origin with a wrong Sec-Fetch-Site',
      { Origin: WEB_URL, 'Sec-Fetch-Site': 'cross-site' },
    ],
    ['neither header', {}],
    // With a cookie, the exception of the applications does not apply.
    ['an Authorization header', { Authorization: 'DPoP x' }],
  ])('refuses %s', async (_case, headers) => {
    const response = await request(app.nest.getHttpServer())
      .patch('/api/me')
      .set({ Cookie: `app-session=${tokenOf(browser)}`, ...headers })
      .send({ name: 'Invadida' });
    expect(outcome(response)).toBe('403 cross_site_request');
  });

  it.each(['application/x-www-form-urlencoded', 'text/plain', 'multipart/form-data; boundary=x'])(
    'refuses a body in %s, even from this site',
    async (type) => {
      const response = await request(app.nest.getHttpServer())
        .patch('/api/me')
        .set({ Cookie: `app-session=${tokenOf(browser)}`, Origin: WEB_URL, 'Content-Type': type })
        .send('{"name":"Invadida"}');
      expect(outcome(response)).toBe('400 validation_failed');
    },
  );

  it('covers the public routes, and changed nothing', async () => {
    const foreign = { Origin: 'https://evil.example', 'Sec-Fetch-Site': 'cross-site' };
    const token = tokenOf(browser);
    // Signing somebody in to the account of the attacker is an attack too.
    const answers = [
      await browser.post('/api/auth/sign-in', { email, password: PASSWORD }, foreign),
      await browser.post('/api/auth/sign-out', undefined, foreign),
    ];
    expect(answers.map(outcome)).toEqual(['403 cross_site_request', '403 cross_site_request']);
    expect(tokenOf(browser)).toBe(token);
    expect((await browser.get('/api/me')).body).toMatchObject({ user: { name: 'marta' } });
  });
});

describe('headers', () => {
  it('no answer is kept in a cache, not even an error', async () => {
    const { browser } = await person('nina');
    const answers = [
      await browser.get('/api/me'),
      await app.browser().get('/api/me'),
      await browser.get('/api/unknown'),
      await browser.post('/api/auth/sign-out', undefined, { Origin: 'https://evil.example' }),
    ];
    expect(answers.map(({ status }) => status)).toEqual([200, 401, 404, 403]);
    for (const answer of answers) {
      const headers = answer.headers as Record<string, string>;
      expect(headers).toMatchObject({
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff',
        'referrer-policy': 'no-referrer',
      });
      expect(headers).not.toHaveProperty('x-powered-by');
      expect(headers).not.toHaveProperty('access-control-allow-origin');
    }
  });

  it('protects the cookies, with __Host- and Secure in https', async () => {
    const { email } = await person('olga');
    const [plain = ''] = (await signIn(app.browser(), email)).get('Set-Cookie') ?? [];
    expect(plain).toMatch(
      /^app-session=[\w-]{43}; Path=\/; Expires=[^;]+; HttpOnly; SameSite=Lax$/,
    );

    const origin = 'https://app.example.com';
    const secure = await createTestApp({ WEB_URL: origin });
    try {
      const browser = secure.browser();
      const post = (path: string, body: object) => browser.post(path, body, { Origin: origin });
      const started = await post('/api/auth/sign-up', { name: 'Olga', email, password: PASSWORD });
      const { code } = await secure.lastEmail(email);
      const confirmed = await post('/api/auth/sign-up/confirm', { code });
      const written = [started, confirmed]
        .flatMap((response) => response.get('Set-Cookie') ?? [])
        .filter((cookie) => !cookie.includes('=;'));
      expect(written.map((cookie) => cookie.split('=', 1)[0])).toEqual([
        '__Host-app-flow',
        '__Host-app-session',
      ]);
      for (const cookie of written)
        expect(cookie).toMatch(/; Path=\/; Expires=[^;]+; HttpOnly; Secure; SameSite=Lax$/);
      expect((await browser.get('/api/me')).status).toBe(200);

      // A subdomain can plant the name without the prefix, and only that one.
      const planted = secure.browser();
      planted.cookies.set('app-session', browser.cookies.get('__Host-app-session') ?? '');
      expect((await planted.get('/api/me')).status).toBe(401);
    } finally {
      await secure.close();
    }
  });
});
