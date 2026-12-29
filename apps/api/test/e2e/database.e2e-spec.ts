import { randomUUID } from 'node:crypto';
import pg from 'pg';
import type { AppConfig } from '../../src/config/config.module.js';
import { AuthDatabase } from '../../src/database/auth-database.js';
import { TenantViolationError } from '../../src/database/context.js';
import { UnsafeDatabaseRoleError } from '../../src/database/roles.js';
import { TenantDatabase } from '../../src/database/tenant-database.js';
import { createTestDatabase, type TestDatabase } from '../support/database.js';

const [ONE, TWO] = [randomUUID(), randomUUID()];
/** Ana is in the first tenant, Caio in the second, and Bia in both. */
const [ana, bia, caio] = [randomUUID(), randomUUID(), randomUUID()];
const [itemOne, itemTwo] = [randomUUID(), randomUUID()];

const DENIED = { code: '42501', message: expect.stringContaining('permission denied') as string };
const RLS = { message: expect.stringContaining('row-level security') as string };

let database: TestDatabase;
let tenants: TenantDatabase;
let auth: AuthDatabase;
/** One connection of each role, without Prisma in the way. */
let runtime: pg.Client;
let authentication: pg.Client;

const configFor = (urls: { DATABASE_URL?: string; DATABASE_URL_AUTH?: string }) =>
  urls as AppConfig;

beforeAll(async () => {
  database = await createTestDatabase();
  const { urls, sql } = database;
  const now = 'now(), now()';
  await sql(
    `INSERT INTO users (id, name, email, created_at, updated_at) VALUES
      ($1, 'Ana', 'ana@example.com', ${now}), ($2, 'Bia', 'bia@example.com', ${now}),
      ($3, 'Caio', 'caio@example.com', ${now})`,
    [ana, bia, caio],
  );
  await sql(
    `INSERT INTO tenants (id, name, created_at, updated_at) VALUES ($1, 'One', ${now}), ($2, 'Two', ${now})`,
    [ONE, TWO],
  );
  await sql(
    `INSERT INTO memberships (id, tenant_id, user_id, role) VALUES
      (gen_random_uuid(), $1, $3, 'owner'), (gen_random_uuid(), $1, $4, 'member'),
      (gen_random_uuid(), $2, $4, 'member'), (gen_random_uuid(), $2, $5, 'owner')`,
    [ONE, TWO, ana, bia, caio],
  );
  await sql(
    `INSERT INTO items (id, tenant_id, title, created_at, updated_at) VALUES
      ($1, $3, 'one', ${now}), ($2, $4, 'two', ${now})`,
    [itemOne, itemTwo, ONE, TWO],
  );
  await sql(
    `INSERT INTO invitations (id, tenant_id, email, role, token_hash, invited_by_user_id, expires_at) VALUES
      (gen_random_uuid(), $1, 'x@example.com', 'member', 'hash-one', $3, now() + interval '1 day'),
      (gen_random_uuid(), $2, 'x@example.com', 'member', 'hash-two', $4, now() + interval '1 day')`,
    [ONE, TWO, ana, caio],
  );
  await sql(
    `INSERT INTO audit_logs (id, tenant_id, action) VALUES
      (gen_random_uuid(), $1, 'test'), (gen_random_uuid(), $2, 'test')`,
    [ONE, TWO],
  );
  await sql(`INSERT INTO security_events (id, type) VALUES (gen_random_uuid(), 'test')`);

  tenants = new TenantDatabase(configFor({ DATABASE_URL: urls.runtime }));
  auth = new AuthDatabase(configFor({ DATABASE_URL_AUTH: urls.auth }));
  runtime = new pg.Client({ connectionString: urls.runtime });
  authentication = new pg.Client({ connectionString: urls.auth });
  await Promise.all([runtime.connect(), authentication.connect()]);
});

afterAll(async () => {
  await Promise.all([
    runtime?.end(),
    authentication?.end(),
    tenants?.onModuleDestroy(),
    auth?.onModuleDestroy(),
  ]);
  await database?.drop();
});

describe('isolation between tenants, with raw SQL that no filter of Prisma touches', () => {
  const scope = { tenantId: ONE, userId: ana };

  it('reads only the rows of the tenant in use', async () => {
    const found = await tenants.forTenant(scope, async (tx) => ({
      items: await tx.$queryRaw`SELECT id::text FROM items`,
      byId: await tx.$queryRaw`SELECT id FROM items WHERE id = ${itemTwo}::uuid`,
      members: await tx.$queryRaw`SELECT DISTINCT tenant_id::text FROM memberships`,
      invitations: await tx.$queryRaw`SELECT DISTINCT tenant_id::text FROM invitations`,
      logs: await tx.$queryRaw`SELECT DISTINCT tenant_id::text FROM audit_logs`,
      tenants: await tx.$queryRaw`SELECT id::text FROM tenants`,
    }));
    const onlyMine = [{ tenant_id: ONE }];
    expect(found).toEqual({
      items: [{ id: itemOne }],
      byId: [],
      members: onlyMine,
      invitations: onlyMine,
      logs: onlyMine,
      tenants: [{ id: ONE }],
    });
  });

  it('does not add the other tenants of the person', async () => {
    const found = await tenants.forTenant({ tenantId: ONE, userId: bia }, async (tx) => ({
      members: await tx.$queryRaw`SELECT DISTINCT tenant_id::text FROM memberships`,
      tenants: (await tx.tenant.findMany()).map(({ id }) => id),
    }));
    expect(found).toEqual({ members: [{ tenant_id: ONE }], tenants: [ONE] });
  });

  it('does not write in another tenant', async () => {
    const insert = tenants.forTenant(
      scope,
      (tx) =>
        tx.$executeRaw`INSERT INTO items (id, tenant_id, title, updated_at)
          VALUES (gen_random_uuid(), ${TWO}::uuid, 'planted', now())`,
    );
    await expect(insert).rejects.toMatchObject(RLS);
    const move = tenants.forTenant(
      scope,
      (tx) => tx.$executeRaw`UPDATE items SET tenant_id = ${TWO}::uuid WHERE id = ${itemOne}::uuid`,
    );
    await expect(move).rejects.toMatchObject(RLS);
    const counts = await tenants.forTenant(scope, async (tx) => [
      await tx.$executeRaw`UPDATE items SET title = 'changed' WHERE id = ${itemTwo}::uuid`,
      await tx.$executeRaw`DELETE FROM items WHERE id = ${itemTwo}::uuid`,
      await tx.$executeRaw`UPDATE tenants SET name = 'changed' WHERE id = ${TWO}::uuid`,
    ]);
    expect(counts).toEqual([0, 0, 0]);
    expect(await database.sql('SELECT id::text, title FROM items ORDER BY title')).toEqual([
      { id: itemOne, title: 'one' },
      { id: itemTwo, title: 'two' },
    ]);
  });

  it('writes in its own tenant', async () => {
    const counts = await tenants.forTenant(scope, async (tx) => {
      const { id } = await tx.item.create({ data: { title: 'new', tenantId: TWO } });
      return [
        await tx.$executeRaw`UPDATE items SET title = 'newer' WHERE id = ${id}::uuid`,
        await tx.$executeRaw`DELETE FROM items WHERE id = ${id}::uuid`,
      ];
    });
    expect(counts).toEqual([1, 1]);
  });

  it('keeps the tenant in a query that is returned without await', async () => {
    const items = await tenants.forTenant(scope, (tx) => tx.item.findMany());
    expect(items.map(({ id }) => id)).toEqual([itemOne]);
  });

  it('does not change tenant half way', async () => {
    const nested = tenants.forTenant(scope, () =>
      tenants.forTenant({ tenantId: TWO, userId: ana }, (tx) => tx.item.findMany()),
    );
    await expect(nested).rejects.toThrow(TenantViolationError);
  });

  it('sees and writes nothing without a tenant, also after a transaction that had one', async () => {
    const everything = async () => {
      let rows = 0;
      for (const table of ['items', 'memberships', 'invitations', 'audit_logs', 'tenants', 'users'])
        rows += (await runtime.query(`SELECT id FROM ${table}`)).rowCount ?? 0;
      return rows;
    };
    expect(await everything()).toBe(0);

    await runtime.query('BEGIN');
    await runtime.query(`SELECT set_config('app.tenant_id', $1, true)`, [ONE]);
    expect((await runtime.query('SELECT 1 FROM items')).rowCount).toBe(1);
    await runtime.query('COMMIT');
    expect(await everything()).toBe(0);

    const insert = `INSERT INTO items (id, tenant_id, title, updated_at) VALUES (gen_random_uuid(), $1, 'x', now())`;
    await expect(runtime.query(insert, [ONE])).rejects.toMatchObject(RLS);
  });
});

describe('what each person reaches', () => {
  const emails = (rows: { email: string }[]) => rows.map(({ email }) => email[0]).sort();
  const query = 'SELECT email FROM users';

  it('shows only the people of the tenant in use', async () => {
    const seen = (tenantId: string, userId: string | null) =>
      tenants.forTenant({ tenantId, userId }, async (tx) =>
        emails(await tx.$queryRawUnsafe(query)),
      );
    expect(await seen(ONE, ana)).toEqual(['a', 'b']);
    expect(await seen(TWO, bia)).toEqual(['b', 'c']);
    expect(await seen(ONE, null)).toEqual(['a', 'b']);
  });

  it('shows, before there is a tenant, only the person and their own memberships', async () => {
    const seen = await tenants.forPerson(bia, async (tx) => ({
      users: emails(await tx.$queryRawUnsafe(query)),
      members: await tx.$queryRaw`SELECT DISTINCT user_id::text FROM memberships`,
      tenants: await tx.tenant.count(),
      items: await tx.item.count(),
    }));
    expect(seen).toEqual({ users: ['b'], members: [{ user_id: bia }], tenants: 2, items: 0 });
    const others = await tenants.forPerson(ana, (tx) => tx.tenant.findMany());
    expect(others.map(({ id }) => id)).toEqual([ONE]);
  });

  it('shows an invitation only to who has its token', async () => {
    expect(await tenants.findInvitation('hash-one')).toMatchObject({ tenantId: ONE });
    expect(await tenants.findInvitation('hash-three')).toBeNull();
    expect(await tenants.findInvitation('')).toBeNull();

    await runtime.query('BEGIN');
    await runtime.query(`SELECT set_config('app.invitation_token_hash', 'hash-two', true)`);
    const { rows } = await runtime.query('SELECT token_hash FROM invitations');
    const accepted = await runtime.query('UPDATE invitations SET accepted_at = now()');
    await runtime.query('ROLLBACK');
    expect(rows).toEqual([{ token_hash: 'hash-two' }]);
    expect(accepted.rowCount).toBe(0);
  });
});

describe('what each role reaches', () => {
  const tablesWhere = async (condition: string) =>
    (
      await database.sql<{ name: string }>(
        `SELECT c.relname::text AS name FROM pg_class c
         WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p') AND ${condition}
         ORDER BY 1`,
      )
    ).map(({ name }) => name);
  const hasTenant = `EXISTS (SELECT 1 FROM pg_attribute a
    WHERE a.attrelid = c.oid AND a.attname = 'tenant_id' AND NOT a.attisdropped)`;
  const reaches = (role: string) =>
    ['SELECT', 'INSERT', 'UPDATE', 'REFERENCES']
      .map((privilege) => `has_any_column_privilege('${role}', c.oid, '${privilege}')`)
      .concat(`has_table_privilege('${role}', c.oid, 'DELETE, TRUNCATE, TRIGGER')`)
      .join(' OR ');

  it('keeps credentials away from the business code', async () => {
    const oauth = await tablesWhere(`c.relname LIKE 'oauth%'`);
    expect(oauth.length).toBeGreaterThan(0);
    for (const table of ['password_credentials', 'sessions', 'totp_credentials', ...oauth])
      await expect(runtime.query(`SELECT 1 FROM ${table}`)).rejects.toMatchObject(DENIED);
    await expect(runtime.query('SELECT disabled_at FROM users')).rejects.toMatchObject(DENIED);
    await expect(runtime.query(`UPDATE users SET name = 'x'`)).rejects.toMatchObject(DENIED);
    // A new table of the authentication enters here alone.
    expect(await tablesWhere(`NOT ${hasTenant} AND (${reaches('app_runtime')})`)).toEqual([
      'tenants',
      'users',
    ]);
  });

  it('keeps business data away from the authentication code', async () => {
    for (const table of ['tenants', 'items'])
      await expect(authentication.query(`SELECT 1 FROM ${table}`)).rejects.toMatchObject(DENIED);
    expect(
      await tablesWhere(`(${hasTenant} OR c.relname = 'tenants') AND (${reaches('app_auth')})`),
    ).toEqual([]);
  });

  it('never changes nor deletes a history', async () => {
    const histories = [
      [runtime, 'audit_logs', 'action'],
      [authentication, 'security_events', 'type'],
    ] as const;
    for (const [client, table, column] of histories)
      for (const statement of [
        `UPDATE ${table} SET ${column} = 'x'`,
        `DELETE FROM ${table}`,
        `TRUNCATE ${table}`,
      ])
        await expect(client.query(statement)).rejects.toMatchObject(DENIED);
  });

  it('has row level security, enabled and forced, on every table of a tenant', async () => {
    expect(await tablesWhere(hasTenant)).toEqual(
      expect.arrayContaining(['audit_logs', 'invitations', 'items', 'memberships']),
    );
    const unprotected = await tablesWhere(
      `(${hasTenant} OR c.relname IN ('tenants', 'users'))
       AND NOT (c.relrowsecurity AND c.relforcerowsecurity)`,
    );
    expect(unprotected).toEqual([]);
  });
});

describe('start of the API', () => {
  const start = async (service: TenantDatabase | AuthDatabase) => {
    try {
      await service.onModuleInit();
    } finally {
      await service.onModuleDestroy();
    }
  };
  const business = (DATABASE_URL: string) => start(new TenantDatabase(configFor({ DATABASE_URL })));
  const signIn = (DATABASE_URL_AUTH: string) =>
    start(new AuthDatabase(configFor({ DATABASE_URL_AUTH })));

  it('accepts the role of each address', async () => {
    await business(database.urls.runtime);
    await signIn(database.urls.auth);
  });

  it('refuses the owner, the superuser and the role of the other address', async () => {
    const { superuser, owner, runtime: runtimeUrl, auth: authUrl } = database.urls;
    for (const url of [superuser, owner, authUrl])
      await expect(business(url)).rejects.toThrow(UnsafeDatabaseRoleError);
    for (const url of [superuser, owner, runtimeUrl])
      await expect(signIn(url)).rejects.toThrow(UnsafeDatabaseRoleError);
  });

  it.each([
    ['app_runtime', 'INSERT', 'external_identities'],
    ['app_runtime', 'INSERT', 'sessions'],
    ['app_runtime', 'DELETE', 'password_credentials'],
    ['app_runtime', 'SELECT', 'oauth_codes'],
    ['app_runtime', 'SELECT', 'security_events'],
    ['app_runtime', 'SELECT (disabled_at)', 'users'],
    ['app_runtime', 'UPDATE (email)', 'users'],
    ['app_auth', 'INSERT', 'memberships'],
    ['app_auth', 'DELETE', 'items'],
    ['app_auth', 'SELECT', 'tenants'],
  ])('refuses %s with %s on %s', async (role, privilege, table) => {
    const [run, url] =
      role === 'app_runtime' ? [business, database.urls.runtime] : [signIn, database.urls.auth];
    await database.sql(`GRANT ${privilege} ON ${table} TO ${role}`);
    try {
      await expect(run(url)).rejects.toThrow(`can reach ${table}`);
    } finally {
      await database.sql(`REVOKE ${privilege} ON ${table} FROM ${role}`);
    }
    await run(url);
  });

  it('refuses a database where a table lost its row level security', async () => {
    await database.sql('ALTER TABLE items DISABLE ROW LEVEL SECURITY');
    try {
      await expect(business(database.urls.runtime)).rejects.toThrow(
        'no row level security on items',
      );
    } finally {
      await database.sql('ALTER TABLE items ENABLE ROW LEVEL SECURITY');
    }
    await business(database.urls.runtime);
  });
});
