import { randomBytes } from 'node:crypto';
import pg from 'pg';

export interface TestDatabase {
  /** The address of this database for each role. */
  urls: { superuser: string; owner: string; runtime: string; auth: string };
  /** As superuser, whom RLS does not stop: prepares, ages and inspects rows. */
  sql: <Row extends pg.QueryResultRow>(text: string, values?: unknown[]) => Promise<Row[]>;
  drop: () => Promise<void>;
}

function address(role: 'SUPERUSER' | 'OWNER' | 'RUNTIME' | 'AUTH', database?: string): string {
  const value = process.env[`TEST_URL_${role}`];
  if (!value) throw new Error('The test Postgres is not running (test/support/global-setup.mjs)');
  const url = new URL(value);
  if (database) url.pathname = `/${database}`;
  return url.href;
}

async function administer(...statements: string[]): Promise<void> {
  const client = new pg.Client({ connectionString: address('SUPERUSER', 'postgres') });
  await client.connect();
  try {
    for (const statement of statements) await client.query(statement);
  } finally {
    await client.end();
  }
}

/** A database only for this test file, already migrated. */
export async function createTestDatabase(): Promise<TestDatabase> {
  const template = new URL(address('OWNER')).pathname.slice(1);
  const name = `test_${randomBytes(8).toString('hex')}`;
  // A copy brings the permissions of the tables, but not the ones of the database itself.
  await administer(
    `CREATE DATABASE ${name} OWNER app_owner TEMPLATE ${template}`,
    `REVOKE ALL ON DATABASE ${name} FROM PUBLIC`,
    `GRANT CONNECT ON DATABASE ${name} TO app_runtime, app_auth`,
  );
  const urls = {
    superuser: address('SUPERUSER', name),
    owner: address('OWNER', name),
    runtime: address('RUNTIME', name),
    auth: address('AUTH', name),
  };
  const pool = new pg.Pool({ connectionString: urls.superuser, max: 2 });
  return {
    urls,
    sql: async <Row extends pg.QueryResultRow>(text: string, values?: unknown[]) =>
      (await pool.query<Row>(text, values)).rows,
    drop: async () => {
      await pool.end();
      await administer(`DROP DATABASE ${name} WITH (FORCE)`);
    },
  };
}
