// The compiled API on a new and migrated database. One process for all, started by Playwright.
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { createDatabase, databaseUrl, startPostgres } from '../../scripts/postgres.mjs';

const apiDirectory = new URL('../../apps/api/', import.meta.url);
const cwd = fileURLToPath(apiDirectory);
const data = process.env.DATA_DIRECTORY;
const secret = () => randomBytes(32).toString('base64url');

const freePort = () =>
  new Promise((resolve, reject) => {
    const server = createServer().once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });

await mkdir(data, { recursive: true });
// Playwright ends this process by force on Windows, so nothing can be erased at the end. A file still
// locked by the run before does not matter: each run has a cluster of its own.
for (const entry of await readdir(data))
  await rm(`${data}/${entry}`, { recursive: true, force: true }).catch(() => {});

const port = await freePort();
const passwords = { superuser: secret(), owner: secret(), runtime: secret(), auth: secret() };
const { server, admin } = await startPostgres({
  directory: `${data}/postgres-${process.pid}`,
  port,
  persistent: true,
  passwords,
});
await createDatabase(admin, 'app');

const { status } = spawnSync(
  process.execPath,
  [createRequire(apiDirectory).resolve('prisma/build/index.js'), 'migrate', 'deploy'],
  {
    cwd,
    stdio: 'inherit',
    env: {
      ...process.env,
      DATABASE_URL_MIGRATIONS: databaseUrl('app_owner', passwords.owner, port, 'app'),
    },
  },
);
if (status !== 0) {
  await server.stop();
  process.exit(1);
}

const authUrl = databaseUrl('app_auth', passwords.auth, port, 'app');
// For support/age-sign-in.mjs. The password dies with this cluster.
await writeFile(`${data}/auth-database-url`, authUrl);

const api = spawn(process.execPath, ['dist/main.js'], {
  cwd,
  stdio: 'inherit',
  env: {
    ...process.env,
    DATABASE_URL: databaseUrl('app_runtime', passwords.runtime, port, 'app'),
    DATABASE_URL_AUTH: authUrl,
    AUTH_PEPPER: secret(),
    AUTH_ENCRYPTION_KEYS: secret(),
  },
});
api.on('exit', (code) => void server.stop().finally(() => process.exit(code ?? 1)));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => api.kill(signal));
