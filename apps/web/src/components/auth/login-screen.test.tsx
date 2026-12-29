import { fireEvent, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { navigateTo } from '@/lib/browser';
import { apiError, mockApi } from '@/test/api';
import { renderInApp } from '@/test/render';
import { LoginScreen } from './login-screen';

vi.mock('@/lib/browser', () => ({ navigateTo: vi.fn() }));

function open(props: Partial<Parameters<typeof LoginScreen>[0]> = {}) {
  return renderInApp(<LoginScreen providers={[]} returnTo="/settings" {...props} />);
}

function signIn() {
  fireEvent.change(screen.getByLabelText(/E-mail/), { target: { value: ' a@example.com ' } });
  fireEvent.change(screen.getByLabelText(/^Senha/), { target: { value: 'a password' } });
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
}

it('signs in, forgets the previous data and opens where the person was going', async () => {
  const api = mockApi([200, { next: 'signed_in' }]);
  const { queryClient } = open();
  queryClient.setQueryData(['items'], ['of another person']);
  signIn();
  await waitFor(() => expect(navigateTo).toHaveBeenCalledWith('/settings'));
  expect(queryClient.getQueryData(['items'])).toBeUndefined();
  expect(JSON.parse(api.mock.calls[0]![1]!.body as string)).toEqual({
    email: 'a@example.com',
    password: 'a password',
  });
});

it('asks for the second step, and only enters after it', async () => {
  mockApi(
    [200, { next: 'mfa' }],
    [400, apiError('invalid_code', 'Código incorreto.')],
    [200, { next: 'signed_in' }],
  );
  vi.mocked(navigateTo).mockClear();
  open();
  signIn();
  const code = await screen.findByLabelText(/Código/);
  fireEvent.change(code, { target: { value: '000000' } });
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
  expect(await screen.findByText('Código incorreto.')).toBeInTheDocument();
  expect(navigateTo).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
  await waitFor(() => expect(navigateTo).toHaveBeenCalledWith('/settings'));
});

it('shows below each field what the API says about it', async () => {
  mockApi([
    400,
    apiError('validation_failed', 'Confira.', { fieldMessages: { email: 'Informe o e-mail.' } }),
  ]);
  open();
  signIn();
  await screen.findByText('Informe o e-mail.');
  expect(screen.getByLabelText(/E-mail/)).toHaveAccessibleDescription('Informe o e-mail.');
  expect(screen.getByLabelText(/E-mail/)).toBeInvalid();
});

it('says how long to wait after many attempts', async () => {
  mockApi([429, apiError('too_many_requests', 'Muitas tentativas.', { retryAfter: 600 })]);
  open();
  signIn();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Muitas tentativas. Tempo de espera: 10 min.',
  );
});

it('sends to a provider with the way back', () => {
  open({ providers: [{ id: 'google', name: 'Google' }] });
  expect(screen.getByRole('link', { name: 'Continuar com Google' })).toHaveAttribute(
    'href',
    '/api/auth/provider/google/start?purpose=sign_in&returnTo=%2Fsettings',
  );
});

it('opens in the second step for who came from a provider', () => {
  open({ secondFactor: true });
  expect(screen.getByLabelText(/Código/)).toHaveFocus();
});
