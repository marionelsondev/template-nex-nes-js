import { afterEach, expect, it, vi } from 'vitest';
import { me } from '@/test/render';
import { meQueryKey, type Me } from './access';
import { ApiRequestError } from './api-client';
import { navigateTo } from './browser';
import { createQueryClient, handleApiError } from './query-client';

vi.mock('./browser', () => ({ navigateTo: vi.fn() }));
afterEach(() => vi.mocked(navigateTo).mockReset());

const refuse = (person: Me | null) => {
  const client = createQueryClient();
  if (person) client.setQueryData(meQueryKey, person);
  handleApiError(client, new ApiRequestError(401, 'unauthenticated', 'Entre de novo.'));
};

it('a session that ended leads to the sign-in, and back to the same screen', () => {
  window.history.replaceState(null, '', '/tasks?open=t1');
  refuse(me);
  expect(navigateTo).toHaveBeenCalledWith('/login?returnTo=%2Ftasks%3Fopen%3Dt1');
});

it('without a session before, each screen says it', () => {
  refuse({ ...me, demo: true });
  refuse(null);
  expect(navigateTo).not.toHaveBeenCalled();
});
