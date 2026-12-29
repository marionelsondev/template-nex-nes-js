import type { ApiErrorBody, ApiErrorCode } from '@app/shared/web';

/**
 * Error of an API call. The interface decides what to show by the stable code, never by the text of
 * the message; the messages, including the one of each field, come ready from the API.
 */
export class ApiRequestError extends Error {
  /** What each field needs, to show below it. */
  readonly fieldMessages: Record<string, string> | undefined;
  /** Seconds until it may be tried again (429). */
  readonly retryAfter: number | undefined;

  constructor(
    readonly status: number,
    /** Undefined: the answer did not come from the API (a proxy, or the API is down). */
    readonly code: ApiErrorCode | undefined,
    message: string,
    details: Pick<ApiErrorBody, 'fieldMessages' | 'retryAfter'> = {},
  ) {
    super(message);
    this.name = 'ApiRequestError';
    this.fieldMessages = details.fieldMessages;
    this.retryAfter = details.retryAfter;
  }
}

export function isApiRequestError(error: unknown): error is ApiRequestError {
  return error instanceof ApiRequestError;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  /** Goes as JSON. */
  body?: unknown;
  signal?: AbortSignal | undefined;
  /** `manual`: an answer that sends the browser elsewhere is a success, and is not followed. */
  redirect?: RequestRedirect;
}

const OFFLINE = 'Não foi possível conectar. Confira sua conexão e tente de novo.';
const UNAVAILABLE = 'O serviço não respondeu. Tente de novo em instantes.';

async function readJson(response: Response, signal?: AbortSignal): Promise<unknown> {
  try {
    return (await response.json()) as unknown;
  } catch {
    // Given up on while the answer was arriving: it did not come empty.
    signal?.throwIfAborted();
    return undefined;
  }
}

function toError(status: number, payload: unknown): ApiRequestError {
  const body = (payload ?? {}) as Partial<ApiErrorBody>;
  if (body.code && body.message) return new ApiRequestError(status, body.code, body.message, body);
  return new ApiRequestError(status, undefined, UNAVAILABLE);
}

/**
 * Calls the API through the domain of the web (relative path `/api/...`, which Next forwards) with
 * the session cookie. Nothing is checked here: the API validates what it receives and says what is
 * wrong, in an `ApiRequestError`. Without an answer it is a `TypeError`, as in `fetch`, but with a
 * text for the person instead of the one of the browser.
 */
export async function apiRequest<T = void>(
  path: string,
  { method = 'GET', body, signal, redirect = 'follow' }: RequestOptions = {},
): Promise<T> {
  const response = await fetch(path, {
    method,
    cache: 'no-store',
    credentials: 'same-origin',
    signal: signal ?? null,
    redirect,
    ...(body !== undefined && {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
  }).catch((error: unknown) => {
    if (signal?.aborted || !(error instanceof TypeError)) throw error;
    throw new TypeError(OFFLINE, { cause: error });
  });
  if (response.type === 'opaqueredirect') return undefined as T;
  const payload = await readJson(response, signal);
  if (!response.ok) throw toError(response.status, payload);
  return payload as T;
}

/** The wait is of seconds, or of an hour after many attempts. */
export const waitText = (seconds: number) =>
  seconds > 90 ? `${Math.ceil(seconds / 60)} min` : `${seconds} s`;

/** What to say about a refusal. The text comes from the API; here only the wait is added to it. */
export function errorText(error: Error): string {
  return isApiRequestError(error) && error.retryAfter
    ? `${error.message} Tempo de espera: ${waitText(error.retryAfter)}.`
    : error.message;
}
