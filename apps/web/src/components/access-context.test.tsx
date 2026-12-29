import { act, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useMe } from '@/components/access-context';
import { reloadPage } from '@/lib/browser';
import { mockApi } from '@/test/api';
import { me, renderInApp } from '@/test/render';

vi.mock('@/lib/browser', () => ({ navigateTo: vi.fn(), reloadPage: vi.fn() }));
afterEach(() => vi.mocked(reloadPage).mockReset());

const Name = () => <p>{useMe().user.name}</p>;
const comeBack = () => act(() => void window.dispatchEvent(new Event('focus')));

it('starts again when another tab changed the organization or the person', async () => {
  for (const other of [
    { ...me, tenant: { ...me.tenant!, id: 'tenant-2' } },
    { ...me, tenant: null },
    { ...me, user: { ...me.user, id: 'user-2' } },
  ]) {
    vi.mocked(reloadPage).mockReset();
    mockApi([200, other]);
    const { unmount } = renderInApp(<Name />);
    comeBack();
    await waitFor(() => expect(reloadPage).toHaveBeenCalledOnce());
    expect(screen.queryByText(me.user.name)).not.toBeInTheDocument();
    unmount();
  }
});

it('stays, with the new data, when it is the same person in the same organization', async () => {
  mockApi([200, { ...me, user: { ...me.user, name: 'Novo Nome' } }]);
  renderInApp(<Name />);
  comeBack();
  expect(await screen.findByText('Novo Nome')).toBeInTheDocument();
  expect(reloadPage).not.toHaveBeenCalled();
});

it('asks nothing in the demonstration', () => {
  const api = mockApi();
  renderInApp(<Name />, { ...me, demo: true });
  comeBack();
  expect(api).not.toHaveBeenCalled();
});
