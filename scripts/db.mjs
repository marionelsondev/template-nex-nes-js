// `pnpm db`: the development database, without Docker. It stays running until Ctrl+C, and the data
// lives in .data/postgres. `docker compose up -d` gives the same database in a container.
import { fileURLToPath } from 'node:url';
import { createDatabase, startPostgres } from './postgres.mjs';

try {
  process.loadEnvFile(new URL('../.env', import.meta.url));
} catch {
  console.error('Falta o arquivo .env. Rode antes: pnpm run setup');
  process.exit(1);
}

const port = Number(process.env.POSTGRES_HOST_PORT ?? 5460);
try {
  const { server, admin } = await startPostgres({
    directory: fileURLToPath(new URL('../.data/postgres', import.meta.url)),
    port,
    persistent: true,
    passwords: {
      superuser: process.env.POSTGRES_SUPERUSER_PASSWORD,
      owner: process.env.APP_OWNER_PASSWORD,
      runtime: process.env.APP_RUNTIME_PASSWORD,
      auth: process.env.APP_AUTH_PASSWORD,
    },
  });
  await createDatabase(admin, 'app');
  console.log(`Postgres pronto em 127.0.0.1:${port} (Ctrl+C encerra).`);

  let stopping = false;
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'])
    process.on(signal, () => {
      if (stopping) return;
      stopping = true;
      void server.stop().finally(() => process.exit(0));
    });
  setInterval(() => {}, 1 << 30);
} catch (error) {
  console.error(error.message);
  // invalid_password: the .env was written again, and the cluster keeps the passwords of the old one.
  if (error.code === '28P01')
    console.error('As senhas do .env não são as de .data/postgres: recupere o .env antigo.');
  process.exitCode = 1;
}
