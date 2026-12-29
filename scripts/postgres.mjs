// A real PostgreSQL without Docker, from the binaries of the `embedded-postgres` package. Used by
// `pnpm db`, by the tests of the API and by Playwright.
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import EmbeddedPostgres from 'embedded-postgres';
import pg from 'pg';

const sqlFile = (name) => readFile(new URL(`../docker/postgres/${name}`, import.meta.url), 'utf8');

/** One statement, in a connection of its own. */
export async function run(connection, sql, values) {
  const client = new pg.Client(connection);
  await client.connect();
  try {
    return await client.query(sql, values);
  } finally {
    await client.end();
  }
}

/** Creates the database with its permissions, if it does not exist. */
export async function createDatabase(admin, name) {
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error(`Invalid database name: ${name}`);
  const client = new pg.Client({ ...admin, database: 'postgres' });
  await client.connect();
  try {
    const found = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [name]);
    if (found.rowCount) return;
    await client.query(
      `CREATE DATABASE ${name} OWNER app_owner ENCODING 'UTF8' LOCALE 'C' TEMPLATE template0`,
    );
    await client.query(`REVOKE ALL ON DATABASE ${name} FROM PUBLIC`);
    await client.query(`GRANT CONNECT ON DATABASE ${name} TO app_runtime, app_auth`);
  } finally {
    await client.end();
  }
  await run({ ...admin, database: name }, await sqlFile('database.sql'));
}

/**
 * Starts the server in `directory`, creating the cluster and the three roles on the first time.
 * @returns the server and the connection of the superuser
 */
export async function startPostgres({ directory, port, passwords, persistent }) {
  const quiet = () => {};
  const server = new EmbeddedPostgres({
    databaseDir: directory,
    port,
    user: 'postgres',
    password: passwords.superuser,
    persistent,
    // initdb writes the path of its own files into the cluster, in the code page of Windows, and a
    // UTF-8 cluster refuses a path such as C:\\Users\\João. Only the maintenance databases have this
    // encoding: createDatabase always asks for UTF-8.
    initdbFlags: [`--encoding=${process.platform === 'win32' ? 'WIN1252' : 'UTF8'}`, '--locale=C'],
    postgresFlags: ['-c', 'listen_addresses=127.0.0.1'],
    onLog: quiet,
    onError: quiet,
  });
  if (!existsSync(`${directory}/PG_VERSION`)) await server.initialise();
  try {
    await server.start();
  } catch {
    // The package rejects without a reason.
    throw new Error(
      `O Postgres não iniciou. A porta ${port} ou a pasta ${directory} já está em uso?`,
    );
  }
  const admin = { host: '127.0.0.1', port, user: 'postgres', password: passwords.superuser };
  const connection = { ...admin, database: 'postgres' };
  try {
    // Asked to the server: a first start that stopped half way left a cluster without the roles.
    const found = await run(connection, "SELECT 1 FROM pg_roles WHERE rolname = 'app_owner'");
    if (!found.rowCount) {
      let roles = await sqlFile('roles.sql');
      for (const name of ['owner', 'runtime', 'auth'])
        roles = roles.replaceAll(`:'${name}_password'`, pg.escapeLiteral(passwords[name]));
      await run(connection, roles);
    }
  } catch (error) {
    await server.stop();
    throw error;
  }
  return { server, admin };
}

export const databaseUrl = (role, password, port, database) =>
  `postgresql://${role}:${encodeURIComponent(password)}@127.0.0.1:${port}/${database}`;
