import type { ApiErrorBody } from '@app/shared/web';
import { expect, it, vi } from 'vitest';
import { apiRequest, ApiRequestError } from './api-client';

const answer = (make: () => Response | Promise<Response>) => {
  const send = vi.fn<typeof fetch>(async () => make());
  vi.stubGlobal('fetch', send);
  return send;
};

it('sends JSON and gives what came', async () => {
  const send = answer(() => Response.json({ ok: true }));
  await expect(apiRequest('/api/items', { method: 'POST', body: { title: 'a' } })).resolves.toEqual(
    {
      ok: true,
    },
  );
  expect(send).toHaveBeenCalledWith(
    '/api/items',
    expect.objectContaining({
      method: 'POST',
      body: '{"title":"a"}',
      headers: { 'content-type': 'application/json' },
      credentials: 'same-origin',
    }),
  );
});

it('accepts an answer without a body', async () => {
  answer(() => new Response(null, { status: 204 }));
  await expect(apiRequest('/api/auth/sign-out', { method: 'POST' })).resolves.toBeUndefined();
});

it('throws what the API said, field by field', async () => {
  const body: ApiErrorBody = {
    statusCode: 429,
    code: 'too_many_requests',
    message: 'Muitas tentativas.',
    fieldMessages: { email: 'Informe um e-mail válido.' },
    retryAfter: 30,
  };
  answer(() => Response.json(body, { status: 429 }));
  const error = await apiRequest('/api/x').catch((reason: unknown) => reason);
  expect(error).toBeInstanceOf(ApiRequestError);
  expect(error).toMatchObject({
    status: 429,
    code: 'too_many_requests',
    message: 'Muitas tentativas.',
    fieldMessages: { email: 'Informe um e-mail válido.' },
    retryAfter: 30,
  });
});

it('has a text of its own when the answer is not from the API', async () => {
  answer(() => new Response('<html>Bad gateway</html>', { status: 502 }));
  await expect(apiRequest('/api/x')).rejects.toMatchObject({
    status: 502,
    code: undefined,
    message: 'O serviço não respondeu. Tente de novo em instantes.',
  });
});

it('says there is no connection in the language of the person', async () => {
  answer(() => Promise.reject(new TypeError('Failed to fetch')));
  await expect(apiRequest('/api/x')).rejects.toThrow(/Não foi possível conectar/);
});
