import { expect, test } from '@playwright/test';
import { emailWith } from '../support/outbox.ts';
import { callApi, enterAsNew, newPerson } from '../support/people.ts';
import { isRefusal, watchProblems } from '../support/problems.ts';

test('invites a second person, who creates an account and enters the same organization', async ({
  page,
  browser,
}) => {
  await enterAsNew(page, 'Dora Alves', 'Livraria da Dora');
  const invited = newPerson('Enzo Dias');
  await page.goto('/settings/members');
  await page.getByRole('button', { name: 'Convidar' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'E-mail' }).fill(invited.email);
  await dialog.getByRole('button', { name: 'Enviar convite' }).click();
  await expect(page.getByRole('listitem').getByText(invited.email)).toBeVisible();

  const guestContext = await browser.newContext();
  const guest = await guestContext.newPage();
  const problems = await watchProblems(guest);
  const { url } = await emailWith('action', invited.email);
  expect(url).toMatch(/\/invite#[\w-]+$/);
  await guest.goto(url);
  await expect(guest.getByRole('heading', { name: 'Convite para Livraria da Dora' })).toBeVisible();
  // The token leaves the address, and with it the history.
  await expect(guest).toHaveURL(/\/invite$/);

  await guest.getByRole('button', { name: 'Criar conta' }).click();
  await guest.waitForURL('**/sign-up?**');
  await guest.getByRole('textbox', { name: 'Nome' }).fill(invited.name);
  await guest.getByRole('textbox', { name: 'E-mail' }).fill(invited.email);
  await guest.getByRole('textbox', { name: 'Senha' }).fill(invited.password);
  await guest.getByRole('button', { name: 'Criar conta' }).click();
  await guest.getByRole('textbox', { name: 'Código' }).fill(await emailWith('code', invited.email));
  await guest.getByRole('button', { name: 'Confirmar' }).click();
  await guest.getByRole('button', { name: 'Aceitar convite' }).click();
  await guest.waitForURL('**/home');
  // The one refusal is /api/me saying that nobody was signed in.
  expect(problems.filter((problem) => !isRefusal(problem))).toEqual([]);

  await page.reload();
  await expect(page.getByText('Enzo Dias', { exact: true })).toBeVisible();
  // A member sees who is there, but manages nothing.
  await guest.goto('/settings/members');
  await expect(guest.getByText('Dora Alves', { exact: true })).toBeVisible();
  await expect(guest.getByRole('button', { name: 'Convidar' })).toHaveCount(0);
  await guestContext.close();
});

test('changes organization, and each one has only its own data', async ({ page }) => {
  await enterAsNew(page, 'Kátia Reis', 'Primeira');
  await callApi(page, 'POST', '/api/items', { title: 'Só da Primeira' });
  await page.goto('/home');
  await page.getByRole('button', { name: 'Menu da conta' }).click();
  await page.getByRole('menuitem', { name: 'Nova organização' }).click();
  await page.getByRole('textbox', { name: 'Nome da organização' }).fill('Segunda');
  await page.getByRole('button', { name: 'Criar organização' }).click();
  await page.waitForURL('**/home');
  expect(await callApi(page, 'GET', '/api/items')).toEqual([]);

  await page.getByRole('button', { name: 'Menu da conta' }).click();
  await expect(page.getByRole('menuitemradio', { name: 'Segunda' })).toBeChecked();
  const reloaded = page.waitForEvent('load');
  await page.getByRole('menuitemradio', { name: 'Primeira' }).click();
  await reloaded;
  await page.getByRole('button', { name: 'Menu da conta' }).click();
  await expect(page.getByRole('menuitemradio', { name: 'Primeira' })).toBeChecked();
  expect(await callApi(page, 'GET', '/api/items')).toMatchObject([{ title: 'Só da Primeira' }]);
});

test('never shows the items of another organization', async ({ page, browser }) => {
  await enterAsNew(page, 'Fábio Nunes', 'Empresa Um');
  const item = await callApi<{ id: string }>(page, 'POST', '/api/items', { title: 'Sigiloso' });
  expect(await callApi<{ title: string }[]>(page, 'GET', '/api/items')).toMatchObject([
    { title: 'Sigiloso' },
  ]);

  const otherContext = await browser.newContext();
  const other = await otherContext.newPage();
  await enterAsNew(other, 'Gabi Melo', 'Empresa Dois');
  expect(await callApi(other, 'GET', '/api/items')).toEqual([]);
  await other.goto('/settings/members');
  await expect(other.getByText('Gabi Melo (você)')).toBeVisible();
  await expect(other.getByText('Fábio Nunes')).toHaveCount(0);
  const status = await other.evaluate(
    async (id) => (await fetch(`/api/items/${id}`, { method: 'DELETE' })).status,
    item.id,
  );
  expect(status).toBe(404);
  await otherContext.close();
});
