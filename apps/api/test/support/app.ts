import { randomBytes, randomInt } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import type { MeResponse, RecoveryCodes, TotpEnrollment } from '@app/shared';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request, { type Response } from 'supertest';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/app.setup.js';
import { currentStep, totpAt } from '../../src/crypto/totp.js';
import type { Message } from '../../src/email/messages.js';
import { createTestDatabase, type TestDatabase } from './database.js';

export const WEB_URL = 'http://localhost:3400';
export const PASSWORD = 'uma senha comprida de teste';

type Email = Message & { to: string };

export interface TestApp {
  nest: NestExpressApplication;
  /** As superuser: prepares, ages and inspects rows. */
  sql: TestDatabase['sql'];
  browser: () => Browser;
  /**
   * Waits for a message to this address that was not returned yet, and gives the newest. `subject`
   * tells it from another one on its way, such as a security notice.
   */
  lastEmail: (to: string, subject?: RegExp) => Promise<Email>;
  close: () => Promise<void>;
}

/** The API as main.ts builds it, with a database only for this test file. */
export async function createTestApp(env: NodeJS.ProcessEnv = {}): Promise<TestApp> {
  const database = await createTestDatabase();
  const directory = await mkdtemp(join(tmpdir(), 'app-test-email-'));
  const outbox = join(directory, 'outbox.jsonl');
  const key = () => randomBytes(32).toString('base64url');
  Object.assign(process.env, {
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    WEB_URL,
    DATABASE_URL: database.urls.runtime,
    DATABASE_URL_AUTH: database.urls.auth,
    AUTH_PEPPER: key(),
    AUTH_ENCRYPTION_KEYS: key(),
    AUTH_BREACHED_PASSWORDS: '0',
    TRUSTED_PROXY_HOPS: '1',
    EMAIL_OUTBOX_FILE: outbox,
    ...env,
  });
  const nest = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
    bodyParser: false,
    // An error at the start fails the test instead of ending the process.
    abortOnError: false,
  });
  configureApp(nest);
  // Already listening, supertest does not open and close it around each request.
  await nest.listen(0, '127.0.0.1');

  const returned = new Set<number>();
  return {
    nest,
    sql: database.sql,
    browser: () => new Browser(nest),
    lastEmail: async (to, subject = /./) => {
      for (const start = Date.now(); Date.now() - start < 10_000; await sleep(25)) {
        // A last line without its end is still being written.
        const lines = (await readFile(outbox, 'utf8').catch(() => '')).split('\n').slice(0, -1);
        const found = lines
          .map((line, index) => ({ index, email: JSON.parse(line) as Email }))
          .filter(({ email }) => email.to === to && subject.test(email.subject));
        const newest = found.at(-1);
        if (newest && !returned.has(newest.index)) {
          for (const { index } of found) returned.add(index);
          return newest.email;
        }
      }
      throw new Error(`No new e-mail to ${to} with the subject ${subject}`);
    },
    close: async () => {
      await nest.close();
      await database.drop();
      await rm(directory, { recursive: true, force: true });
    },
  };
}

type Method = 'get' | 'post' | 'patch' | 'delete';
type Headers = Record<string, string>;

/** Keeps cookies and sends the headers a page of WEB_URL sends. Each one has an address of its own. */
export class Browser {
  readonly cookies = new Map<string, string>();
  readonly ip = `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`;

  constructor(private readonly app: NestExpressApplication) {}

  get = (path: string, headers?: Headers) => this.send('get', path, undefined, headers);
  post = (path: string, body?: object, headers?: Headers) => this.send('post', path, body, headers);
  patch = (path: string, body?: object, headers?: Headers) =>
    this.send('patch', path, body, headers);
  delete = (path: string, headers?: Headers) => this.send('delete', path, undefined, headers);

  private async send(
    method: Method,
    path: string,
    body?: object,
    headers: Headers = {},
  ): Promise<Response> {
    const call = request(this.app.getHttpServer())
      [method](path)
      .set('Sec-Fetch-Site', 'same-origin')
      .set('X-Forwarded-For', this.ip);
    if (method !== 'get') call.set('Origin', WEB_URL);
    if (this.cookies.size)
      call.set('Cookie', [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; '));
    const response = await call.set(headers).send(body);
    this.keep(response.get('Set-Cookie') ?? []);
    return response;
  }

  private keep(headers: string[]): void {
    for (const header of headers) {
      const [, name = '', value = ''] = /^([^=]+)=([^;]*)/.exec(header) ?? [];
      const expires = /;\s*expires=([^;]+)/i.exec(header)?.[1];
      if (expires && Date.parse(expires) <= Date.now()) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }
}

/** The body of a success. The helpers below prepare a test, so a refusal there is an error. */
function bodyOf<T>(response: Response): T {
  if (!response.ok)
    throw new Error(
      `${response.request.method} ${response.request.url}: ${response.status} ${response.text}`,
    );
  return response.body as T;
}

/** Creates an account with PASSWORD, through the code of the e-mail, and leaves it signed in. */
export async function signUp(
  app: TestApp,
  browser: Browser,
  name: string,
  email: string,
): Promise<MeResponse['user']> {
  bodyOf(await browser.post('/api/auth/sign-up', { name, email, password: PASSWORD }));
  const { code } = await app.lastEmail(email, /código/);
  bodyOf(await browser.post('/api/auth/sign-up/confirm', { code }));
  return bodyOf<MeResponse>(await browser.get('/api/me')).user;
}

/** Creates a tenant, which becomes the one in use, and gives its id. */
export async function createTenant(browser: Browser, name: string): Promise<string> {
  const { tenant } = bodyOf<MeResponse>(await browser.post('/api/tenants', { name }));
  if (!tenant) throw new Error('The new tenant is not in use');
  return tenant.id;
}

/** Turns on the second factor. `code` gives one that works now, as many times as asked. */
export async function enableMfa(app: TestApp, browser: Browser) {
  const { user } = bodyOf<MeResponse>(await browser.get('/api/me'));
  const { secret } = bodyOf<TotpEnrollment>(await browser.post('/api/me/mfa/totp'));
  const { recoveryCodes } = bodyOf<RecoveryCodes>(
    await browser.post('/api/me/mfa/totp/confirm', { code: totpAt(secret, currentStep()) }),
  );
  return {
    recoveryCodes,
    code: async () => {
      // Forgets the last step used: without this, each code would wait 30 seconds for the next.
      await app.sql('UPDATE totp_credentials SET last_step = 0 WHERE user_id = $1', [user.id]);
      return totpAt(secret, currentStep());
    },
  };
}
