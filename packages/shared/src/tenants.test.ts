import { expect, it } from 'vitest';
import {
  createAppBodySchema,
  createInvitationBodySchema,
  createItemBodySchema,
  createTenantBodySchema,
  updateTenantBodySchema,
} from './tenants.js';

it('refuses a link or control characters in the name of an organization, which goes in invitations', () => {
  const accepts = (name: string) => createTenantBodySchema.safeParse({ name }).success;
  expect(accepts('Padaria São João')).toBe(true);
  expect(accepts('Entre em https://example.com')).toBe(false);
  expect(accepts('Padaria\nSão João')).toBe(false);
  expect(accepts('P')).toBe(false);
});

it('changes only what an update brings', () => {
  expect(updateTenantBodySchema.parse({ requireMfa: true })).toEqual({ requireMfa: true });
});

it('keeps the e-mail of an invitation in lower case, as the account has it', () => {
  expect(createInvitationBodySchema.parse({ email: 'Bia@Example.com', role: 'member' })).toEqual({
    email: 'bia@example.com',
    role: 'member',
  });
  expect(
    createInvitationBodySchema.safeParse({ email: 'bia@example.com', role: 'root' }).success,
  ).toBe(false);
});

it('creates an item to do when nothing says otherwise', () => {
  expect(createItemBodySchema.parse({ title: ' Ligar ' })).toEqual({
    title: 'Ligar',
    status: 'todo',
  });
});

it('says in plain words what is missing in an application', () => {
  const app = { name: 'Painel', kind: 'public', redirectUris: [], scopes: [] };
  const { error } = createAppBodySchema.safeParse(app);
  expect(error?.issues.map(({ message }) => message)).toEqual([
    'Informe o endereço de retorno.',
    'Escolha pelo menos uma permissão.',
  ]);
});
