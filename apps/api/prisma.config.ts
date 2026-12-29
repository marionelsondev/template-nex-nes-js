import { defineConfig } from 'prisma/config';

try {
  process.loadEnvFile(new URL('../../.env', import.meta.url));
} catch {
  // Without .env the variables come from the environment.
}

/**
 * The Prisma CLI (migrations) connects with the role that owns the schema. The running API never has
 * this address. `prisma generate` opens no connection, so there it may be missing.
 */
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.DATABASE_URL_MIGRATIONS ?? '' },
});
