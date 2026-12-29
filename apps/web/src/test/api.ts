import { vi } from 'vitest';

/** Answers of the API in order, one for each call. The calls made are in `mock.calls`. */
export function mockApi(...answers: [status: number, body?: unknown][]) {
  const api = vi.fn<typeof fetch>();
  for (const [status, body] of answers) {
    api.mockResolvedValueOnce(
      new Response(body === undefined ? null : JSON.stringify(body), { status }),
    );
  }
  vi.stubGlobal('fetch', api);
  return api;
}

export const apiError = (code: string, message: string, details: object = {}) => ({
  code,
  message,
  ...details,
});
