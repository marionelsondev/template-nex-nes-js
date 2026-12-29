'use client';

import { useQuery } from '@tanstack/react-query';
import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { mePath, meQueryKey, type Me } from '@/lib/access';
import { apiRequest } from '@/lib/api-client';
import { reloadPage } from '@/lib/browser';

const MeContext = createContext<Me | null>(null);

/**
 * Gives the screens who is using the app. It starts with what the server read (`(app)/layout.tsx`)
 * and follows the query cache: a change of name shows up everywhere.
 *
 * The session is of the whole browser, and another tab may have changed the person or the
 * organization. This one would go on showing the data of before, and what it saves would go to the
 * other organization. So it asks again whenever the person comes back, and then starts from zero.
 */
export function MeProvider({ me, children }: { me: Me; children: ReactNode }) {
  const { data, refetch } = useQuery({
    queryKey: meQueryKey,
    queryFn: ({ signal }) => apiRequest<Me>(mePath, { signal }),
    initialData: me,
    staleTime: 60_000,
    enabled: !me.demo,
  });
  useEffect(() => {
    if (me.demo) return;
    const ask = () => void refetch({ cancelRefetch: false });
    // `pageshow`: the browser may bring back a page it kept whole.
    const events = ['focus', 'pageshow'];
    events.forEach((event) => window.addEventListener(event, ask));
    return () => events.forEach((event) => window.removeEventListener(event, ask));
  }, [me.demo, refetch]);

  const changed = data.user.id !== me.user.id || data.tenant?.id !== me.tenant?.id;
  useEffect(() => {
    if (changed) reloadPage();
  }, [changed]);
  return changed ? null : <MeContext value={data}>{children}</MeContext>;
}

/** Who is using the app. Only inside `(app)`. */
export function useMe(): Me {
  const me = useContext(MeContext);
  if (!me) throw new Error('useMe only works inside MeProvider');
  return me;
}
