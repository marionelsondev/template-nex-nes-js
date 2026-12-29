import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { DATA_DIRECTORY } from './environment.ts';
import { emailWith } from './outbox.ts';

export interface Person {
  name: string;
  email: string;
  password: string;
}

export const newPerson = (name: string): Person => ({
  name,
  email: `${randomUUID()}@example.com`,
  password: 'uma senha comprida de teste',
});

/**
 * Calls the API as a page of the app does: same origin, same cookies. It prepares what a test needs
 * but is not testing, so a refusal is an error.
 */
export async function callApi<T = unknown>(
  page: Page,
  method: 'GET' | 'POST',
  path: string,
  body?: object,
): Promise<T> {
  if (page.url() === 'about:blank') await page.goto('/login');
  const { status, text } = await page.evaluate(
    async ([method, path, body]) => {
      const response = await fetch(path, {
        method,
        ...(body && { headers: { 'content-type': 'application/json' }, body }),
      });
      return { status: response.status, text: await response.text() };
    },
    [method, path, body && JSON.stringify(body)] as const,
  );
  if (status >= 400) throw new Error(`${method} ${path}: ${status} ${text}`);
  return (text ? JSON.parse(text) : undefined) as T;
}

/** Leaves the page signed in with a new account and, if asked, an organization of its own. */
export async function enterAsNew(page: Page, name: string, tenant?: string): Promise<Person> {
  const person = newPerson(name);
  await callApi(page, 'POST', '/api/auth/sign-up', person);
  const code = await emailWith('code', person.email);
  await callApi(page, 'POST', '/api/auth/sign-up/confirm', { code });
  if (tenant) await callApi(page, 'POST', '/api/tenants', { name: tenant });
  return person;
}

export async function fillSignIn(page: Page, { email, password }: Omit<Person, 'name'>) {
  await page.getByLabel('E-mail').fill(email);
  await page.getByRole('textbox', { name: 'Senha' }).fill(password);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
}

export async function signOut(page: Page): Promise<void> {
  // The settings have a sidebar of their own, without the menu.
  await page.goto('/home');
  await page.getByRole('button', { name: 'Menu da conta' }).click();
  await page.getByRole('menuitem', { name: 'Sair' }).click();
  await page.waitForURL('**/login');
}

/** The same as waiting 11 minutes: a sensitive action asks again who is there. */
export function ageSignIn({ email }: Person): void {
  const script = fileURLToPath(new URL('age-sign-in.mjs', import.meta.url));
  execFileSync(process.execPath, [script, `${DATA_DIRECTORY}/auth-database-url`, email]);
}
