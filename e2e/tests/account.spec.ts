import { expect, test } from '@playwright/test';
import { emailWith } from '../support/outbox.ts';
import { callApi, enterAsNew, fillSignIn, newPerson, signOut } from '../support/people.ts';
import { totp } from '../support/totp.ts';

test('creates an account with the code of the e-mail, creates an organization, leaves and comes back', async ({
  page,
}) => {
  const person = newPerson('Ana Souza');
  await page.goto('/sign-up');
  await page.getByLabel('Nome').fill(person.name);
  await page.getByLabel('E-mail').fill(person.email);
  await page.getByRole('textbox', { name: 'Senha' }).fill(person.password);
  await page.getByRole('button', { name: 'Criar conta' }).click();

  await page.getByLabel('Código').fill(await emailWith('code', person.email));
  await page.getByRole('button', { name: 'Confirmar' }).click();

  await page.waitForURL('**/organization/new');
  await page.getByLabel('Nome da organização').fill('Padaria São João');
  await page.getByRole('button', { name: 'Criar organização' }).click();
  await page.waitForURL('**/home');

  await page.getByRole('button', { name: 'Menu da conta' }).click();
  await expect(page.getByRole('menuitemradio', { name: 'Padaria São João' })).toBeChecked();
  await page.keyboard.press('Escape');

  await signOut(page);
  await page.goto('/home');
  await page.waitForURL('**/login');
  await fillSignIn(page, person);
  await page.waitForURL('**/home');
});

test('refuses a wrong password without telling whether the account exists', async ({ page }) => {
  const person = await enterAsNew(page, 'Bia Lima', 'Oficina da Bia');
  await callApi(page, 'POST', '/api/auth/sign-out');

  await page.goto('/login');
  const messages: (string | null)[] = [];
  for (const email of [person.email, newPerson('Ninguém').email]) {
    await fillSignIn(page, { email, password: 'outra senha qualquer' });
    const alert = page.getByRole('main').getByRole('alert');
    await expect(alert).toBeVisible();
    messages.push(await alert.textContent());
    await page.reload();
  }
  expect(messages[0]).toBe(messages[1]);
  await page.goto('/home');
  await expect(page).toHaveURL(/\/login/);
});

test('turns on the two-step verification and enters with it', async ({ page }) => {
  const person = await enterAsNew(page, 'Caio Reis', 'Estúdio do Caio');
  await page.goto('/settings/security');
  await page.getByRole('button', { name: 'Ativar' }).click();
  const dialog = page.getByRole('dialog');
  // The secret, for who cannot read the QR code.
  const secret = await dialog.getByLabel('Chave').inputValue();
  await dialog.getByRole('textbox', { name: 'Código' }).fill(totp(secret));
  await dialog.getByRole('button', { name: 'Ativar' }).click();
  await expect(dialog.getByRole('listitem')).toHaveCount(10);
  const recovery = await dialog.getByRole('listitem').first().innerText();
  await dialog.getByRole('checkbox', { name: 'Guardei os códigos' }).check();
  await dialog.getByRole('button', { name: 'Fechar' }).click();
  await expect(page.getByText('Restam 10.')).toBeVisible();

  await signOut(page);
  await fillSignIn(page, person);
  const code = page.getByRole('textbox', { name: 'Código' });
  await expect(code).toBeVisible();
  // The password alone opens nothing.
  expect(await page.evaluate(async () => (await fetch('/api/me')).status)).toBe(401);
  await code.fill('000000');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toBeVisible();
  await code.fill(totp(secret, 1));
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.waitForURL('**/home');

  // Without the telephone.
  await signOut(page);
  await fillSignIn(page, person);
  await page.getByRole('button', { name: 'Usar um código de recuperação' }).click();
  await page.getByRole('textbox', { name: 'Código de recuperação' }).fill(recovery);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.waitForURL('**/home');
});
