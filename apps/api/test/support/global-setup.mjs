import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDatabase, databaseUrl, startPostgres } from '../../../../scripts/postgres.mjs';

/** Migrated once; the database of each test file is a copy of it (database.ts). */
const TEMPLATE = 'app_template';

const freePort = () =>
  new Promise((resolve, reject) => {
    const server = createServer().once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });

function migrate(url) {
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    [createRequire(import.meta.url).resolve('prisma/build/index.js'), 'migrate', 'deploy'],
    {
      cwd: fileURLToPath(new URL('../../', import.meta.url)),
      env: { ...process.env, DATABASE_URL_MIGRATIONS: url },
      encoding: 'utf8',
    },
  );
  if (status !== 0) throw new Error(`prisma migrate deploy failed:\n${stdout}\n${stderr}`);
}

export default async function globalSetup() {
  const directory = await mkdtemp(join(tmpdir(), 'app-test-postgres-'));
  let server;
  const stop = async () => {
    await server?.stop();
    // On Windows the files stay locked for a moment after the server ends.
    await rm(directory, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
  };
  try {
    const port = await freePort();
    const password = () => randomBytes(24).toString('base64url');
    const passwords = {
      superuser: password(),
      owner: password(),
      runtime: password(),
      auth: password(),
    };
    const started = await startPostgres({ directory, port, passwords, persistent: true });
    server = started.server;
    await createDatabase(started.admin, TEMPLATE);

    const url = (role, secret) => databaseUrl(role, secret, port, TEMPLATE);
    migrate(url('app_owner', passwords.owner));
    // The workers of Jest inherit these.
    process.env.TEST_URL_SUPERUSER = url('postgres', passwords.superuser);
    process.env.TEST_URL_OWNER = url('app_owner', passwords.owner);
    process.env.TEST_URL_RUNTIME = url('app_runtime', passwords.runtime);
    process.env.TEST_URL_AUTH = url('app_auth', passwords.auth);
    globalThis.stopTestPostgres = stop;
  } catch (error) {
    await stop();
    throw error;
  }
}
