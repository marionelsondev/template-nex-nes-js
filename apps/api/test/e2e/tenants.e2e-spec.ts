import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import pg from 'pg';
import type { CreatedApp, ItemView, MemberView, MeResponse, Role } from '@app/shared';
import { sha256 } from '../../src/crypto/crypto.service.js';
import {
  type Browser,
  createTenant,
  createTestApp,
  enableMfa,
  PASSWORD,
  signUp,
  type TestApp,
} from '../support/app.js';
import { callRoute, outcome, routesOf } from '../support/routes.js';

interface Person {
  id: string;
  email: string;
  browser: Browser;
}

const APP = {
  name: 'Integração',
  kind: 'public',
  redirectUris: ['https://app.example.com/callback'],
  scopes: ['items:read'],
};

let app: TestApp;
let ana: Person;
let bia: Person;
let caio: Person;
let duda: Person;

async function person(name: string): Promise<Person> {
  const browser = app.browser();
  return { browser, ...(await signUp(app, browser, name, `${name.toLowerCase()}@example.com`)) };
}

/** A new tenant with these people, already in use in their sessions. */
async function team(...people: [Person, Role][]) {
  const id = randomUUID();
  await app.sql(
    `INSERT INTO tenants (id, name, created_at, updated_at) VALUES ($1, 'Padaria', now(), now())`,
    [id],
  );
  const members = new Map<Person, string>();
  for (const [who, role] of people) {
    const member = randomUUID();
    members.set(who, `/api/tenant/members/${member}`);
    await app.sql(
      'INSERT INTO memberships (id, tenant_id, user_id, role) VALUES ($1, $2, $3, $4)',
      [member, id, who.id, role],
    );
    await app.sql('UPDATE sessions SET active_tenant_id = $1 WHERE user_id = $2', [id, who.id]);
  }
  return {
    id,
    /** The address of the membership of this person. */
    member: (who: Person) => members.get(who) ?? '',
    roles: async () =>
      Object.fromEntries(
        (
          await app.sql<{ name: string; role: string }>(
            `SELECT u.name, m.role FROM memberships m JOIN users u ON u.id = m.user_id
              WHERE m.tenant_id = $1`,
            [id],
          )
        ).map(({ name, role }) => [name, role]),
      ),
  };
}

/** Invites, and gives what the link of the e-mail carries. */
async function invite(from: Person, email: string, role: Role = 'member') {
  const response = await from.browser.post('/api/tenant/invitations', { email, role });
  expect(outcome(response)).toBe('201');
  const { action } = await app.lastEmail(email, /Convite/);
  const { id } = response.body as { id: string };
  return { id, token: new URL(action?.url ?? '').hash.slice(1) };
}

const accept = (who: Browser, token: string) => who.post('/api/invitations/accept', { token });
const preview = (token: string) => app.browser().post('/api/invitations/preview', { token });
const listItems = async (who: Person) =>
  ((await who.browser.get('/api/items')).body as ItemView[]).map(({ title }) => title);

async function grant(tenantId: string, who: Person): Promise<string> {
  const [client, id] = [randomUUID(), randomUUID()];
  await app.sql(
    `INSERT INTO oauth_clients (id, owner_tenant_id, name, auth_method) VALUES ($1, $2, 'App', 'none')`,
    [client, tenantId],
  );
  await app.sql(
    `INSERT INTO oauth_grants (id, client_id, user_id, granted_tenant_id, expires_at)
      VALUES ($1, $2, $3, $4, now() + interval '1 day')`,
    [id, client, who.id, tenantId],
  );
  return id;
}
const revokedReason = async (id: string) =>
  (
    await app.sql<{ revoked_reason: string | null }>(
      'SELECT revoked_reason FROM oauth_grants WHERE id = $1',
      [id],
    )
  )[0]?.revoked_reason;

beforeAll(async () => {
  app = await createTestApp();
  ana = await person('Ana');
  bia = await person('Bia');
  caio = await person('Caio');
  duda = await person('Duda');
});

afterAll(() => app?.close());

describe('two tenants', () => {
  it('answers 404 to every route with an id of the other one, and changes nothing', async () => {
    const theirs = await team([ana, 'owner'], [caio, 'member']);
    await team([bia, 'owner']);
    const { browser } = ana;
    const created = async (path: string, body: object) =>
      ((await browser.post(path, body)).body as { id: string }).id;
    const item = await created('/api/items', { title: 'Segredo' });
    const oauthApp = await created('/api/tenant/apps', APP);
    const invitation = await invite(ana, 'convidada@example.com');
    const authorization = await grant(theirs.id, ana);
    const [session, identity] = [randomUUID(), randomUUID()];
    await app.sql(
      `INSERT INTO sessions (id, token_hash, user_id, methods, authenticated_at, expires_at)
        VALUES ($1, 'another', $2, '{pwd}', now(), now() + interval '1 day')`,
      [session, ana.id],
    );
    await app.sql(
      `INSERT INTO external_identities (id, user_id, provider, issuer, subject)
        VALUES ($1, $2, 'sso', 'https://sso.example.com', 'ana')`,
      [identity, ana.id],
    );
    const consent = 'h'.repeat(43);
    await app.sql(
      `INSERT INTO oauth_requests
        (id, handle_hash, stage, client_id, redirect_uri, scopes, code_challenge, user_id, expires_at)
        VALUES (gen_random_uuid(), $1, 'consent', $2, $3, '{items:read}', 'c', $4, now() + interval '5 minutes')`,
      [sha256(consent), oauthApp, APP.redirectUris[0], ana.id],
    );
    const member = theirs.member(caio).split('/').at(-1) ?? '';

    const calls: [route: string, id: string, body?: object][] = [
      ['POST /api/tenants/:id/activate', theirs.id],
      ['PATCH /api/tenant/members/:id', member, { role: 'admin' }],
      ['DELETE /api/tenant/members/:id', member],
      ['DELETE /api/tenant/invitations/:id', invitation.id],
      ['PATCH /api/items/:id', item, { title: 'Trocado' }],
      ['DELETE /api/items/:id', item],
      ['GET /api/oauth/consent/:request', consent],
      ['POST /api/oauth/consent/:request', consent, { decision: 'allow' }],
      ['DELETE /api/me/apps/:id', authorization],
      ['DELETE /api/me/sessions/:id', session],
      ['DELETE /api/me/identities/:id', identity],
      ['DELETE /api/tenant/apps/:id', oauthApp],
    ];
    const withId = routesOf(app.nest).filter(
      ({ name, access }) => name.includes('/:') && access[0]?.kind !== 'public',
    );
    expect(calls.map(([route]) => route).sort()).toEqual(withId.map(({ name }) => name).sort());

    const snapshot = async () =>
      Promise.all(
        [
          'memberships',
          'invitations',
          'items',
          'audit_logs',
          'sessions',
          'external_identities',
          'oauth_clients',
          'oauth_requests',
          'oauth_grants',
        ].map((table) => app.sql(`SELECT * FROM ${table} ORDER BY id`)),
      );
    const before = await snapshot();
    for (const [route, id, body] of calls)
      expect([route, outcome(await callRoute(bia.browser, route, id, body))]).toEqual([
        route,
        '404 not_found',
      ]);
    expect(await snapshot()).toEqual(before);

    // The same calls work for who may make them: the 404 did not come from a wrong address.
    for (const [route, id, body] of calls)
      expect([route, outcome(await callRoute(browser, route, id, body))]).toEqual([
        route,
        expect.stringMatching(/^20[04]$/),
      ]);
  });

  it('keeps apart the data of a person who is in both, and switches with a new session token', async () => {
    const one = await team([ana, 'owner']);
    await ana.browser.post('/api/items', { title: 'da primeira' });
    const two = await team([ana, 'member'], [bia, 'owner']);
    const second = await ana.browser.post('/api/items', { title: 'da segunda' });
    expect(await listItems(ana)).toEqual(['da segunda']);
    // The tenant never comes from the request.
    expect(outcome(await ana.browser.post('/api/items', { title: 'x', tenantId: one.id }))).toBe(
      '400 validation_failed',
    );

    const old = app.browser();
    for (const [name, value] of ana.browser.cookies) old.cookies.set(name, value);
    const switched = await ana.browser.post(`/api/tenants/${one.id}/activate`);
    expect((switched.body as MeResponse).tenant).toMatchObject({ id: one.id, role: 'owner' });
    expect(await listItems(ana)).toEqual(['da primeira']);
    const { id } = second.body as ItemView;
    expect(outcome(await ana.browser.delete(`/api/items/${id}`))).toBe('404 not_found');
    expect(outcome(await old.get('/api/me'))).toBe('401 unauthenticated');

    // The role is the one of each tenant.
    expect(outcome(await ana.browser.get('/api/tenant/apps'))).toBe('200');
    await ana.browser.post(`/api/tenants/${two.id}/activate`);
    expect(outcome(await ana.browser.get('/api/tenant/apps'))).toBe('403 forbidden');
  });
});

describe('roles', () => {
  it.each(['owner', 'admin', 'member'] as const)(
    'lets the %s do exactly their part',
    async (role) => {
      const actor = bia;
      const { member } = await team([ana, 'owner'], [actor, role], [caio, 'member']);
      const invitation = await invite(ana, `convite-${role}@example.com`);
      const { id: appId } = (await ana.browser.post('/api/tenant/apps', APP)).body as CreatedApp;
      const { browser } = actor;
      const { id: itemId } = (await browser.post('/api/items', { title: 'Meu' })).body as ItemView;
      const invited = { email: `outro-${role}@example.com`, role: 'member' };

      const everyone = {
        members: await browser.get('/api/tenant/members'),
        items: await browser.get('/api/items'),
        changeItem: await browser.patch(`/api/items/${itemId}`, { status: 'done' }),
        deleteItem: await browser.delete(`/api/items/${itemId}`),
      };
      const managers = {
        rename: await browser.patch('/api/tenant', { name: 'Outro nome' }),
        changeRole: await browser.patch(member(caio), { role: 'admin' }),
        remove: await browser.delete(member(caio)),
        invitations: await browser.get('/api/tenant/invitations'),
        invite: await browser.post('/api/tenant/invitations', invited),
        revoke: await browser.delete(`/api/tenant/invitations/${invitation.id}`),
        apps: await browser.get('/api/tenant/apps'),
        createApp: await browser.post('/api/tenant/apps', APP),
        deleteApp: await browser.delete(`/api/tenant/apps/${appId}`),
      };
      for (const [action, response] of Object.entries(everyone))
        expect([action, outcome(response)]).toEqual([action, expect.stringMatching(/^20\d$/)]);
      for (const [action, response] of Object.entries(managers))
        expect([action, outcome(response)]).toEqual([
          action,
          role === 'member' ? '403 forbidden' : expect.stringMatching(/^20\d$/),
        ]);
    },
  );

  it('never lets an admin create, change or remove an owner', async () => {
    const { member, roles } = await team(
      [ana, 'owner'],
      [duda, 'owner'],
      [bia, 'admin'],
      [caio, 'member'],
    );
    const { browser } = bia;
    const before = await roles();
    const attempts = [
      await browser.post('/api/tenant/invitations', { email: 'nova@example.com', role: 'owner' }),
      await browser.patch(member(caio), { role: 'owner' }),
      await browser.patch(member(bia), { role: 'owner' }),
      await browser.patch(member(ana), { role: 'member' }),
      await browser.delete(member(ana)),
    ];
    expect(attempts.map(outcome)).toEqual(attempts.map(() => '403 forbidden'));
    expect(await roles()).toEqual(before);

    const list = (await browser.get('/api/tenant/members')).body as MemberView[];
    const flags = list.map(({ user, canChangeRole, canRemove }) => [
      user.name,
      canChangeRole,
      canRemove,
    ]);
    expect(Object.fromEntries(flags.map(([name, ...rest]) => [name, rest]))).toEqual({
      Ana: [false, false],
      Duda: [false, false],
      Bia: [true, true],
      Caio: [true, true],
    });
  });

  it('applies a new role in the next request, and ends the invitations above it', async () => {
    const { member, roles } = await team([ana, 'owner'], [bia, 'owner']);
    const asOwner = await invite(bia, duda.email, 'owner');
    const asAdmin = await invite(bia, 'comum@example.com', 'member');
    expect(outcome(await ana.browser.patch(member(bia), { role: 'admin' }))).toBe('200');
    expect(outcome(await bia.browser.patch(member(ana), { role: 'member' }))).toBe('403 forbidden');
    // Otherwise, who loses the role of owner would still have a way to put an owner inside.
    expect(outcome(await accept(duda.browser, asOwner.token))).toBe('404 invitation_invalid');
    expect(outcome(await preview(asAdmin.token))).toBe('200');
    expect(await roles()).toEqual({ Ana: 'owner', Bia: 'admin' });
  });
});

describe('owners', () => {
  it('never lets the last one leave nor give up the role', async () => {
    const { member, roles } = await team([ana, 'owner'], [bia, 'admin']);
    expect(outcome(await ana.browser.delete(member(ana)))).toBe('409 last_owner');
    expect(outcome(await ana.browser.patch(member(ana), { role: 'admin' }))).toBe('409 last_owner');
    expect(await roles()).toEqual({ Ana: 'owner', Bia: 'admin' });
    const [own] = (await ana.browser.get('/api/tenant/members')).body as MemberView[];
    expect(own).toMatchObject({ you: true, canChangeRole: false, canRemove: false });
  });

  it('keeps one of two that go out at the same time', async () => {
    // Several times, because one alone could pass by luck.
    for (let round = 0; round < 8; round++) {
      const { member, roles } = await team([ana, 'owner'], [bia, 'owner']);
      const answers = await Promise.all([
        ana.browser.delete(member(ana)),
        round % 2
          ? bia.browser.delete(member(bia))
          : bia.browser.patch(member(bia), { role: 'member' }),
      ]);
      expect(answers.map(outcome).filter((answer) => answer === '409 last_owner')).toHaveLength(1);
      expect(Object.values(await roles())).toContain('owner');
    }
  });
});

describe('leaving a tenant', () => {
  it('refuses what the person had already asked for when they were taken out', async () => {
    const { id, member } = await team([ana, 'owner'], [caio, 'admin']);
    const pending = await invite(ana, 'pendente@example.com');
    const { id: appId } = (await ana.browser.post('/api/tenant/apps', APP)).body as CreatedApp;
    // Holds the tenant, so the requests pass the guard and then wait behind the removal.
    const holder = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await holder.connect();
    try {
      await holder.query('BEGIN');
      await holder.query(`SELECT set_config('app.tenant_id', $1, true)`, [id]);
      await holder.query('SELECT 1 FROM tenants FOR UPDATE');
      const removal = ana.browser.delete(member(caio));
      const isWaiting = async () =>
        (
          await app.sql(
            `SELECT 1 FROM pg_stat_activity
              WHERE datname = current_database() AND wait_event_type = 'Lock'`,
          )
        ).length > 0;
      while (!(await isWaiting())) await sleep(20);
      const { browser } = caio;
      const late = Promise.all([
        browser.post('/api/tenant/invitations', { email: 'volta@example.com', role: 'admin' }),
        browser.delete(`/api/tenant/invitations/${pending.id}`),
        browser.patch('/api/tenant', { name: 'Tomada' }),
        browser.post('/api/tenant/apps', APP),
        browser.delete(`/api/tenant/apps/${appId}`),
      ]);
      await sleep(500);
      await holder.query('COMMIT');
      expect(outcome(await removal)).toBe('204');
      expect((await late).map(outcome)).toEqual(Array(5).fill('403 forbidden'));
    } finally {
      await holder.end();
    }
    const invitations = (await ana.browser.get('/api/tenant/invitations')).body as object[];
    expect(invitations).toEqual([expect.objectContaining({ id: pending.id })]);
    expect((await ana.browser.get('/api/tenant/apps')).body).toEqual([
      expect.objectContaining({ id: appId }),
    ]);
  });

  it('takes effect in the next request, and ends the applications and the invitations', async () => {
    const other = await team([caio, 'owner']);
    const { id, member } = await team([ana, 'owner'], [caio, 'admin'], [bia, 'member']);
    const [ofCaio, ofBia, elsewhere] = [
      await grant(id, caio),
      await grant(id, bia),
      await grant(other.id, caio),
    ];
    const fromCaio = await invite(caio, 'dele@example.com');
    const fromAna = await invite(ana, 'dela@example.com');
    await ana.browser.post('/api/items', { title: 'da equipe' });

    expect(outcome(await ana.browser.delete(member(caio)))).toBe('204');
    // The same session falls back to the tenant that is left, without the data of the one before.
    const me = (await caio.browser.get('/api/me')).body as MeResponse;
    expect(me.tenants.map((tenant) => tenant.id)).not.toContain(id);
    expect(await listItems(caio)).toEqual([]);
    expect(outcome(await caio.browser.post(`/api/tenants/${id}/activate`))).toBe('404 not_found');
    expect(await Promise.all([ofCaio, ofBia, elsewhere].map(revokedReason))).toEqual([
      'member_removed',
      null,
      null,
    ]);
    expect(outcome(await preview(fromCaio.token))).toBe('404 invitation_invalid');
    expect(outcome(await preview(fromAna.token))).toBe('200');
  });

  it('never gives the applications back with a new invitation, even if ending them failed', async () => {
    const { id, member } = await team([ana, 'owner'], [caio, 'member']);
    const authorized = await grant(id, caio);
    await app.sql('REVOKE UPDATE ON oauth_grants FROM app_auth');
    expect((await ana.browser.delete(member(caio))).status).toBe(500);
    await app.sql('GRANT UPDATE ON oauth_grants TO app_auth');
    expect(outcome(await ana.browser.delete(member(caio)))).toBe('404 not_found');
    expect(await revokedReason(authorized)).toBeNull();

    const { token } = await invite(ana, caio.email);
    expect(outcome(await accept(caio.browser, token))).toBe('200');
    expect(await revokedReason(authorized)).toBe('member_removed');
  });

  it('is possible for a member alone, who then has no tenant', async () => {
    const eva = await person('Eva');
    expect(outcome(await eva.browser.get('/api/items'))).toBe('403 tenant_required');
    const { member } = await team([ana, 'owner'], [bia, 'member'], [eva, 'member']);
    expect(outcome(await eva.browser.delete(member(bia)))).toBe('403 forbidden');
    expect(outcome(await eva.browser.delete(member(eva)))).toBe('204');
    expect(outcome(await eva.browser.get('/api/items'))).toBe('403 tenant_required');
  });
});

it('lets in only who used two steps when the tenant requires it', async () => {
  const fabio = await person('Fabio');
  const gil = await person('Gil');
  const { id } = await team([fabio, 'owner'], [gil, 'member']);
  const authorized = await grant(id, gil);
  const require = () => fabio.browser.patch('/api/tenant', { requireMfa: true });
  // Who does not have it would lock themself out.
  expect(outcome(await require())).toBe('403 mfa_required');
  expect(outcome(await gil.browser.get('/api/items'))).toBe('200');

  await enableMfa(app, fabio.browser);
  expect(outcome(await require())).toBe('200');
  expect(await revokedReason(authorized)).toBe('mfa_required');
  expect(outcome(await fabio.browser.get('/api/items'))).toBe('200');
  expect(outcome(await gil.browser.get('/api/items'))).toBe('403 mfa_required');
  // The account stays open, or there would be no way to turn it on.
  expect(outcome(await gil.browser.get('/api/me'))).toBe('200');

  await enableMfa(app, gil.browser);
  expect(outcome(await gil.browser.get('/api/items'))).toBe('200');
  expect(outcome(await gil.browser.delete('/api/me/mfa/totp'))).toBe('204');
  expect(outcome(await gil.browser.get('/api/items'))).toBe('403 mfa_required');
});

it('counts the organizations of a person also when they are created together', async () => {
  const joana = await person('Joana');
  for (let owned = 0; owned < 19; owned++) await team([joana, 'owner']);
  // The first success changes the token of the session, so some of the others may get a 401.
  const answers = await Promise.all(
    Array.from({ length: 10 }, () => joana.browser.post('/api/tenants', { name: 'Mais uma' })),
  );
  expect(answers.filter(({ status }) => status === 201)).toHaveLength(1);
  const owned = await app.sql('SELECT 1 FROM memberships WHERE user_id = $1', [joana.id]);
  expect(owned).toHaveLength(20);
});

describe('invitations', () => {
  it('leave one link that works when two are sent together', async () => {
    const { id } = await team([ana, 'owner'], [bia, 'admin']);
    for (const email of ['junto1@example.com', 'junto2@example.com', 'junto3@example.com']) {
      const answers = await Promise.all(
        [ana, bia].map(({ browser }) =>
          browser.post('/api/tenant/invitations', { email, role: 'member' }),
        ),
      );
      expect(answers.map(outcome)).toEqual(['201', '201']);
      const live = await app.sql(
        'SELECT 1 FROM invitations WHERE tenant_id = $1 AND email = $2 AND revoked_at IS NULL',
        [id, email],
      );
      expect(live).toHaveLength(1);
    }
  });

  it('do not flood an address nor come without end from a person, whatever the tenant', async () => {
    const [karina, leo] = [await person('Karina'), await person('Leo')];
    const send = async (from: Person, email: string) =>
      outcome(await from.browser.post('/api/tenant/invitations', { email, role: 'member' }));
    const victim = 'vitima@example.com';
    for (let sent = 0; sent < 5; sent++) {
      await team([karina, 'owner']);
      expect(await send(karina, victim)).toBe('201');
    }
    await team([leo, 'owner']);
    expect(await send(leo, victim)).toBe('429 too_many_requests');
    expect(await send(leo, 'outra@example.com')).toBe('201');

    for (let sent = 5; sent < 60; sent++) {
      if (sent === 30) await team([karina, 'owner']);
      expect(await send(karina, `pessoa${sent}@example.com`)).toBe('201');
    }
    await team([karina, 'owner']);
    expect(await send(karina, 'mais-uma@example.com')).toBe('429 too_many_requests');
  });

  it('bring only the invited address in, with the role of the invitation and in the new tenant', async () => {
    await createTenant(caio.browser, 'Do Caio');
    const { id, roles } = await team([ana, 'owner']);
    const { token } = await invite(ana, caio.email, 'admin');
    expect(outcome(await accept(bia.browser, token))).toBe('403 invitation_email_mismatch');
    expect(await roles()).toEqual({ Ana: 'owner' });

    const accepted = await accept(caio.browser, token);
    expect((accepted.body as MeResponse).tenant).toMatchObject({ id, role: 'admin' });
    expect(await roles()).toEqual({ Ana: 'owner', Caio: 'admin' });
    const again = { email: caio.email, role: 'owner' };
    expect(outcome(await ana.browser.post('/api/tenant/invitations', again))).toBe('409 conflict');
  });

  it('work once, even accepted twice at the same time', async () => {
    const second = app.browser();
    await second.post('/api/auth/sign-in', { email: duda.email, password: PASSWORD });
    const { roles } = await team([ana, 'owner']);
    const { token } = await invite(ana, duda.email);
    const answers = await Promise.all([accept(duda.browser, token), accept(second, token)]);
    expect(answers.map(outcome).sort()).toEqual(['200', '404 invitation_invalid']);
    expect(await roles()).toEqual({ Ana: 'owner', Duda: 'member' });
  });

  it('tell nothing without a token that works, and the same for every reason', async () => {
    const { id } = await team([ana, 'owner']);
    const email = duda.email;
    const replaced = await invite(ana, email);
    const live = await invite(ana, email);
    const revoked = await invite(ana, 'revogada@example.com');
    await ana.browser.delete(`/api/tenant/invitations/${revoked.id}`);
    const expired = await invite(ana, 'vencida@example.com');
    await app.sql(`UPDATE invitations SET expires_at = now() - interval '1 second' WHERE id = $1`, [
      expired.id,
    ]);

    expect((await preview(live.token)).body).toEqual({
      tenantName: 'Padaria',
      role: 'member',
      email,
      invitedBy: 'Ana',
    });
    const dead = [replaced.token, revoked.token, expired.token, 'x'.repeat(43), live.id];
    const answers = await Promise.all(dead.map(preview));
    expect(answers.map(({ body }) => body as object)).toEqual(
      dead.map(() => ({
        statusCode: 404,
        code: 'invitation_invalid',
        message: expect.any(String) as string,
      })),
    );
    expect(outcome(await accept(duda.browser, replaced.token))).toBe('404 invitation_invalid');

    // The token is only in the e-mail: neither the database nor the list has it.
    const rows = await app.sql('SELECT * FROM invitations WHERE tenant_id = $1', [id]);
    const list = (await ana.browser.get('/api/tenant/invitations')).body as { id: string }[];
    expect(list.map((one) => one.id)).toEqual([live.id]);
    expect(JSON.stringify([rows, list])).not.toContain(live.token);
  });
});

it('writes in the history who did what', async () => {
  const { id, member } = await team([ana, 'owner'], [bia, 'admin'], [caio, 'member']);
  await ana.browser.patch('/api/tenant', { name: 'Padaria Nova' });
  await ana.browser.patch(member(caio), { role: 'admin' });
  const revoked = await invite(bia, 'revogada@example.com');
  await bia.browser.delete(`/api/tenant/invitations/${revoked.id}`);
  const accepted = await invite(bia, duda.email, 'admin');
  await accept(duda.browser, accepted.token);
  const { id: appId } = (await bia.browser.post('/api/tenant/apps', APP)).body as CreatedApp;
  await bia.browser.delete(`/api/tenant/apps/${appId}`);
  await ana.browser.delete(member(caio));
  await bia.browser.delete(member(bia));
  // Refused, so there is nothing to tell.
  await ana.browser.delete(member(ana));

  const rows = await app.sql<Record<'action' | 'actor' | 'target', string> & { details: object }>(
    `SELECT action, actor_user_id AS actor, target_id AS target, details FROM audit_logs
      WHERE tenant_id = $1 ORDER BY created_at, id`,
    [id],
  );
  expect(
    rows.map(({ action, actor, target, details }) => [action, actor, target, details]),
  ).toEqual([
    ['tenant.updated', ana.id, id, { name: 'Padaria Nova' }],
    ['member.role_changed', ana.id, caio.id, { from: 'member', to: 'admin' }],
    ['invitation.created', bia.id, revoked.id, { role: 'member' }],
    ['invitation.revoked', bia.id, revoked.id, {}],
    ['invitation.created', bia.id, accepted.id, { role: 'admin' }],
    ['invitation.accepted', duda.id, accepted.id, { role: 'admin' }],
    ['app.created', bia.id, appId, { name: APP.name }],
    ['app.deleted', bia.id, appId, { name: APP.name }],
    ['member.removed', ana.id, caio.id, {}],
    ['member.left', bia.id, bia.id, {}],
  ]);
});
