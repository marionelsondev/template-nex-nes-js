import { fireEvent, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/layout/toast-provider';
import { ApiRequestError } from '@/lib/api-client';
import { apiError, mockApi } from '@/test/api';
import { renderInApp } from '@/test/render';
import { ReauthenticationProvider, useConfirmedMutation } from './reauthentication';

const security = {
  hasPassword: true,
  mfa: { enabled: false, recoveryCodesLeft: 0 },
  identities: [],
};
const refusal = () => new ApiRequestError(403, 'reauthentication_required', 'Confirme.');

function Action({ name, call }: { name: string; call: (value: string) => Promise<string> }) {
  const action = useConfirmedMutation({ mutationFn: call });
  return (
    <>
      <button onClick={() => action.mutate(name)}>{name}</button>
      <output aria-label={`${name}: resultado`}>{action.data ?? action.error?.message}</output>
    </>
  );
}

function open(...calls: ((value: string) => Promise<string>)[]) {
  renderInApp(
    <ToastProvider>
      <ReauthenticationProvider email="pessoa@example.com">
        {calls.map((call, index) => (
          <Action key={index} name={`Ação ${index}`} call={call} />
        ))}
      </ReauthenticationProvider>
    </ToastProvider>,
  );
  for (const index of calls.keys()) fireEvent.click(screen.getByText(`Ação ${index}`));
}

const refusedOnce = () =>
  vi
    .fn<(value: string) => Promise<string>>()
    .mockRejectedValueOnce(refusal())
    .mockResolvedValue('Feito');

async function confirm(password: string) {
  fireEvent.change(await screen.findByLabelText(/^Senha/), { target: { value: password } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
}

it('asks who is there and repeats the same call', async () => {
  const api = mockApi(
    [200, security],
    [401, apiError('invalid_credentials', 'Senha incorreta.')],
    [204],
  );
  const call = refusedOnce();
  open(call);
  await confirm('wrong');
  expect(await screen.findByText('Senha incorreta.')).toBeInTheDocument();
  expect(call).toHaveBeenCalledTimes(1);

  await confirm('right');
  expect(await screen.findByText('Feito')).toBeInTheDocument();
  expect(call.mock.calls).toEqual([['Ação 0'], ['Ação 0']]);
  expect(api.mock.lastCall![0]).toBe('/api/auth/reauthenticate');
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});

it('fails with the first answer when the person gives up', async () => {
  mockApi([200, security]);
  const call = refusedOnce();
  open(call);
  await screen.findByLabelText(/^Senha/);
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
  expect(await screen.findByText('Confirme.')).toBeInTheDocument();
  expect(call).toHaveBeenCalledTimes(1);
});

it('asks once for two calls refused together', async () => {
  const api = mockApi([200, security], [204]);
  open(refusedOnce(), refusedOnce());
  await confirm('right');
  await waitFor(() => expect(screen.getAllByText('Feito')).toHaveLength(2));
  expect(api).toHaveBeenCalledTimes(2);
});

it('comes back from a provider to the same address, with its query', async () => {
  window.history.replaceState(null, '', '/oauth/consent?request=a-1');
  mockApi(
    [200, { ...security, hasPassword: false, identities: [{ id: 'i', provider: 'google' }] }],
    [200, { providers: [{ id: 'google', name: 'Google' }] }],
  );
  open(refusedOnce());
  const link = await screen.findByRole('link', { name: 'Confirmar com Google' });
  const { searchParams } = new URL(link.getAttribute('href')!, 'http://app.invalid');
  expect(searchParams.get('purpose')).toBe('reauthenticate');
  expect(searchParams.get('returnTo')).toBe('/oauth/consent?request=a-1');
  window.history.replaceState(null, '', '/');
});

it('does not ask about another refusal', async () => {
  const api = mockApi();
  open(() => Promise.reject(new ApiRequestError(403, 'forbidden', 'Sem permissão.')));
  expect(await screen.findByText('Sem permissão.')).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(api).not.toHaveBeenCalled();
});
