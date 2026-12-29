import { readFileSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';
import {
  API_PORT,
  API_URL,
  DATA_DIRECTORY,
  OUTBOX,
  WEB_DIRECTORY,
  WEB_PORT,
  WEB_URL,
} from './support/environment.ts';

/**
 * The compiled web and API, with a database of their own (support/api.mjs). `pnpm test:e2e`, at the
 * root, builds before; here alone, run `pnpm build:e2e` first.
 */
const routes = `${WEB_DIRECTORY}/.next/routes-manifest.json`;
if (!readFileSync(routes, 'utf8').includes(API_URL))
  throw new Error(`A web foi compilada para outra API, e não ${API_URL}. Rode pnpm build:e2e.`);

export default defineConfig({
  testDir: './tests',
  // One API for all, whose limits of attempts count by address.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  // An unstable test is repaired, not repeated.
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  expect: { timeout: 10_000 },
  use: {
    baseURL: WEB_URL,
    actionTimeout: 15_000,
    locale: 'pt-BR',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      name: 'api',
      command: 'node support/api.mjs',
      url: `${API_URL}/api/health`,
      env: {
        // Not production, which requires https and SMTP.
        NODE_ENV: 'test',
        LOG_LEVEL: 'warn',
        API_PORT: String(API_PORT),
        WEB_URL,
        DATA_DIRECTORY,
        EMAIL_OUTBOX_FILE: OUTBOX,
        AUTH_BREACHED_PASSWORDS: '0',
        TRUSTED_PROXY_HOPS: '1',
        // The API completes what is missing with the .env of the root: a test never sends a message
        // nor shows the providers of this machine.
        SMTP_URL: '',
        GOOGLE_CLIENT_ID: '',
        GOOGLE_CLIENT_SECRET: '',
        OIDC_ISSUER: '',
        OIDC_CLIENT_ID: '',
        OIDC_CLIENT_SECRET: '',
      },
      stdout: 'pipe',
      timeout: 120_000,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
    },
    {
      name: 'web',
      command: 'node scripts/next.mjs start',
      cwd: WEB_DIRECTORY,
      url: `${WEB_URL}/login`,
      // Without the demonstration: every screen of the app requires a session.
      env: { WEB_PORT: String(WEB_PORT), API_INTERNAL_URL: API_URL, TEMPLATE_DEMO: '' },
      timeout: 60_000,
    },
  ],
});
