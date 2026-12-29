import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { WEB_DIRECTORY } from '../support/environment.ts';
import { enterAsNew } from '../support/people.ts';
import { isRefusal, watchProblems } from '../support/problems.ts';

test('keeps the chosen theme after a reload', async ({ page }) => {
  await enterAsNew(page, 'Hugo Prado', 'Ateliê do Hugo');
  await page.goto('/home');
  for (const [name, theme] of [
    ['Escuro', 'dark'],
    ['Claro', 'light'],
  ] as const) {
    await page.getByRole('button', { name: 'Menu da conta' }).click();
    // Not `check()`, which wants the mark at once: it comes with the theme, after the view transition
    // captures the previous one.
    const option = page.getByRole('radio', { name });
    await option.click();
    await expect(option).toBeChecked();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
  }
});

test('opens the design system without a login', async ({ page }) => {
  const response = await page.goto('/design-system');
  expect(response?.status()).toBe(200);
  await expect(page).toHaveURL(/\/design-system$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Design system' })).toBeVisible();
});

/** Every page that was compiled, so that a new one is here without being remembered. */
const routes = Object.values(
  JSON.parse(
    readFileSync(`${WEB_DIRECTORY}/.next/app-path-routes-manifest.json`, 'utf8'),
  ) as Record<string, string>,
)
  .filter((route) => !route.startsWith('/_'))
  .map((route) => route.replace('[...missing]', 'does-not-exist'));
const signedOut = ['/login', '/sign-up', '/forgot-password', '/design-system'];
/** These answer 4xx when opened without a link of their own; the flows are in the other tests. */
const refused = ['/does-not-exist', '/invite', '/oauth/consent'];

for (const theme of ['light', 'dark'] as const) {
  test(`opens every route without a complaint of the browser, ${theme}`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.emulateMedia({ colorScheme: theme });
    const problems = await watchProblems(page);
    const open = async (route: string) => {
      const response = await page.goto(route, { waitUntil: 'networkidle' });
      expect(response?.status(), route).toBe(route === '/does-not-exist' ? 404 : 200);
      expect(response?.headers()['content-security-policy'], route).toContain('nonce-');
      await expect(page.locator('html'), route).toHaveAttribute('data-system-theme', theme);
      const found = problems.splice(0);
      expect(refused.includes(route) ? found.filter((one) => !isRefusal(one)) : found).toEqual([]);
    };

    for (const route of signedOut) await open(route);
    await enterAsNew(page, 'Lia Campos', 'Clínica da Lia');
    problems.length = 0;
    for (const route of routes) await open(route);
  });
}
