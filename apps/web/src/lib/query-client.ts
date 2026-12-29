import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { loginHref, meQueryKey, type Me } from './access';
import { isApiRequestError } from './api-client';
import { navigateTo } from './browser';

/**
 * What every refusal of the API has in common. Without a session anymore, the sign-in opens and
 * comes back to this screen. In the demonstration there was none, and each screen says so itself.
 */
export function handleApiError(client: QueryClient, error: unknown): void {
  if (!isApiRequestError(error) || error.code !== 'unauthenticated') return;
  const me = client.getQueryData<Me>(meQueryKey);
  if (me && !me.demo) navigateTo(loginHref(window.location.pathname + window.location.search));
}

export function createQueryClient(): QueryClient {
  // `client` is assigned right below; the handlers only run after, in events.
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError: (error) => handleApiError(client, error) }),
    mutationCache: new MutationCache({ onError: (error) => handleApiError(client, error) }),
    defaultOptions: {
      // gcTime: coming back to a screen shows the last data right away while it is read again.
      queries: {
        staleTime: 15_000,
        gcTime: 30 * 60_000,
        refetchOnWindowFocus: false,
        retry: false,
      },
    },
  });
  return client;
}
