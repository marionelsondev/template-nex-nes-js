import { expect, test, type Page } from '@playwright/test';
import { openApplication } from '../support/oauth-client.ts';
import { ageSignIn, callApi, enterAsNew, fillSignIn, signOut } from '../support/people.ts';
import { isRefusal, watchProblems } from '../support/problems.ts';

const LOOPBACK = 'http://127.0.0.1/callback';

/** Creates an application in the settings and leaves open the window with its data. */
async function createApplication(page: Page, name: string, kind: string) {
  await page.goto('/settings/apps');
  await page.getByRole('button', { name: 'Criar aplicativo' }).click();
  const dialog = page.getByRole('dialog');
  // The API says what is missing, in words of the screen.
  await dialog.getByRole('button', { name: 'Criar aplicativo' }).click();
  await expect(dialog.getByText('Informe o endereço de retorno.')).toBeVisible();
  await expect(dialog.getByText('Escolha pelo menos uma permissão.')).toBeVisible();

  await dialog.getByRole('textbox', { name: 'Nome' }).fill(name);
  await dialog.getByRole('radio', { name: kind }).check();
  await dialog.getByRole('textbox', { name: 'Endereços de retorno' }).fill(LOOPBACK);
  await dialog.getByRole('checkbox', { name: 'Ver o nome, o e-mail' }).check();
  await dialog.getByRole('checkbox', { name: 'Ver os itens' }).check();
  await dialog.getByRole('button', { name: 'Criar aplicativo' }).click();
  await expect(dialog.getByRole('heading', { name: 'Aplicativo criado' })).toBeVisible();
  return dialog;
}

test('lets an application in after the person signs in and allows', async ({ page }) => {
  const person = await enterAsNew(page, 'Iara Mota', 'Gráfica da Iara');
  await callApi(page, 'POST', '/api/items', { title: 'Cartões' });
  const dialog = await createApplication(page, 'Painel', 'Celular ou computador');
  const id = await dialog.getByLabel('ID do cliente').inputValue();
  // A public application has no secret to keep.
  await expect(dialog.getByLabel('Segredo do cliente')).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Fechar' }).click();
  await signOut(page);

  const problems = await watchProblems(page);
  const application = await openApplication(id);
  await page.goto(await application.authorizeUrl('profile:read items:read'));
  await expect(page).toHaveURL(/\/login\?returnTo=/);
  await fillSignIn(page, person);
  await expect(page.getByRole('heading', { name: 'Autorizar Painel?' })).toBeVisible();
  await expect(page.getByText('Iara Mota, Gráfica da Iara')).toBeVisible();
  await expect(page.getByText('Ver os itens da organização')).toBeVisible();
  await page.getByRole('button', { name: 'Permitir' }).click();

  const token = await application.accessToken();
  await expect(page).toHaveURL((url) => url.href.startsWith(application.redirectUri));
  const items = await application.get('/api/items', token);
  expect(await items.json()).toMatchObject([{ title: 'Cartões' }]);
  // Only what was allowed.
  expect((await application.get('/api/tenant/members', token)).status).toBe(403);
  expect(problems).toEqual([]);

  await page.goto('/settings/security');
  await page.getByRole('button', { name: 'Remover o acesso de Painel' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Remover acesso' }).click();
  await expect(page.getByText('Nenhum aplicativo tem acesso à sua conta.')).toBeVisible();
  expect((await application.get('/api/items', token)).status).toBe(401);
  application.close();
});

test('asks for the password when the sign-in is old, and then goes on', async ({ page }) => {
  const person = await enterAsNew(page, 'João Luz', 'Oficina do João');
  const dialog = await createApplication(page, 'Integração', 'Servidor');
  const id = await dialog.getByLabel('ID do cliente').inputValue();
  const secret = await dialog.getByLabel('Segredo do cliente').inputValue();
  // The secret comes only this time: the window closes after the person says it was kept.
  await expect(dialog.getByRole('button', { name: 'Fechar' })).toBeDisabled();
  await dialog.getByRole('checkbox', { name: 'Guardei o segredo' }).check();
  await dialog.getByRole('button', { name: 'Fechar' }).click();
  await expect(page.getByText(id)).toBeVisible();
  expect(JSON.stringify(await callApi(page, 'GET', '/api/tenant/apps'))).not.toContain(secret);

  ageSignIn(person);
  const problems = await watchProblems(page);
  const application = await openApplication(id, secret);
  await page.goto(await application.authorizeUrl('profile:read'));
  await page.getByRole('button', { name: 'Permitir' }).click();
  const confirmation = page.getByRole('dialog', { name: 'Confirme que é você' });
  await confirmation.getByRole('textbox', { name: 'Senha' }).fill(person.password);
  await confirmation.getByRole('button', { name: 'Confirmar' }).click();

  const me = await application.get('/api/me', await application.accessToken());
  expect(await me.json()).toMatchObject({ user: { email: person.email } });
  // The one refusal is the answer that asks for the password.
  expect(problems.filter((problem) => !isRefusal(problem))).toEqual([]);
  application.close();
});
