import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { navigateTo } from '@/lib/browser';
import { apiError, mockApi } from '@/test/api';
import { renderInApp } from '@/test/render';
import { ConsentScreen, isSafeApplicationUrl } from './consent-screen';

vi.mock('@/lib/browser', () => ({ navigateTo: vi.fn() }));
beforeEach(() => vi.mocked(navigateTo).mockClear());

const view = {
  app: { name: 'Painel', redirectHost: 'app.example.com' },
  tenantName: 'Organização Exemplo',
  user: { name: 'Pessoa Exemplo', email: 'pessoa@example.com' },
  scopes: [{ scope: 'items:read', label: 'Ver os itens da organização' }],
};
const security = {
  hasPassword: true,
  mfa: { enabled: false, recoveryCodesLeft: 0 },
  identities: [],
};
const oldSignIn = apiError('reauthentication_required', 'Confirme que é você para continuar.');
const redirectTo = 'https://app.example.com/callback?code=abc';
const press = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }));

it('allows after confirming who is there, when the sign-in is old', async () => {
  const api = mockApi([200, view], [403, oldSignIn], [200, security], [204], [200, { redirectTo }]);
  renderInApp(<ConsentScreen request="a-1" />);
  await press('Permitir');
  fireEvent.change(await screen.findByLabelText(/^Senha/), { target: { value: 'a password' } });
  await press('Confirmar');
  await waitFor(() => expect(navigateTo).toHaveBeenCalledWith(redirectTo));
  expect(api.mock.lastCall![0]).toBe('/api/oauth/consent/a-1');
  expect(JSON.parse(api.mock.lastCall![1]!.body as string)).toEqual({ decision: 'allow' });
});

it('may still decide after giving up on confirming', async () => {
  mockApi([200, view], [403, oldSignIn], [200, security], [200, { redirectTo }]);
  renderInApp(<ConsentScreen request="a-1" />);
  await press('Permitir');
  await screen.findByLabelText(/^Senha/);
  await press('Cancelar');
  expect(await screen.findByText(oldSignIn.message)).toBeInTheDocument();
  expect(navigateTo).not.toHaveBeenCalled();
  await press('Cancelar');
  await waitFor(() => expect(navigateTo).toHaveBeenCalledWith(redirectTo));
});

it('never follows an address that runs in this page', () => {
  expect(isSafeApplicationUrl('https://app.example.com/callback')).toBe(true);
  expect(isSafeApplicationUrl('com.example.app:/callback')).toBe(true);
  expect(isSafeApplicationUrl('javascript:alert(1)')).toBe(false);
  expect(isSafeApplicationUrl('data:text/html,a')).toBe(false);
});
