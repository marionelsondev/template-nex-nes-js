import type { AuthOptions, MeResponse } from '@app/shared/web';
import { cookies, headers } from 'next/headers';
import { mePath, type Me } from './access';

const base = (
  process.env.API_INTERNAL_URL ?? `http://localhost:${process.env.API_PORT ?? '3401'}`
).replace(/\/+$/, '');

/** Who opens the app without a session while this is a demonstration (`TEMPLATE_DEMO=1`). */
const DEMO: Me = {
  demo: true,
  user: { id: 'demo-user', name: 'Pessoa Exemplo', email: 'pessoa@example.com' },
  tenant: { id: 'demo-tenant', name: 'Organização Exemplo', requireMfa: false, role: 'owner' },
  tenants: [{ id: 'demo-tenant', name: 'Organização Exemplo', role: 'owner' }],
  permissions: {
    canManageTenant: true,
    canManageMembers: true,
    canManageApps: true,
    assignableRoles: ['owner', 'admin', 'member'],
  },
};

/**
 * Who asks for the page, by what the API answers to their cookies. Null: nobody signed in. It throws
 * when the API does not answer, and then `app/error.tsx` offers to try again.
 */
export async function readMe(): Promise<Me | null> {
  const demo = process.env.TEMPLATE_DEMO === '1' ? DEMO : null;
  const [head, jar] = await Promise.all([headers(), cookies()]);
  if (!jar.size) return demo;
  const forwarded = head.get('x-forwarded-for');
  try {
    const response = await fetch(base + mePath, {
      headers: { cookie: jar.toString(), ...(forwarded && { 'x-forwarded-for': forwarded }) },
      cache: 'no-store',
      signal: AbortSignal.timeout(3_000),
    });
    if (response.ok) return (await response.json()) as MeResponse;
    if (response.status === 401) return demo;
    throw new Error(`GET ${mePath} answered ${response.status}`);
  } catch (error) {
    if (demo) return demo;
    throw error;
  }
}

/** The providers to sign in with. The page is drawn with them; without an answer, there are none. */
export async function readAuthOptions(): Promise<AuthOptions> {
  try {
    const response = await fetch(`${base}/api/auth/options`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(3_000),
    });
    if (response.ok) return (await response.json()) as AuthOptions;
  } catch {
    // The API is down: the e-mail and password form says so when it is sent.
  }
  return { providers: [] };
}
