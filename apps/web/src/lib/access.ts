import type { MeResponse } from '@app/shared/web';

/** Who is using the app. `demo`: nobody signed in, and the person and the data are fictitious. */
export type Me = MeResponse & { demo?: true };

export const appHome = '/home';
export const mePath = '/api/me';
export const meQueryKey = ['me'] as const;

const HERE = 'http://app.invalid';

/**
 * Where a link asks to go after the sign-in, or null when it is not a screen of this app: a link
 * could bring any other address. It is read as the browser would read it, which drops tabs and dots.
 */
export function returnPath(path: string | null | undefined): string | null {
  if (!path || path.length > 2000 || !/^\/(?!\/)/.test(path) || /[\\\p{Cc}]/u.test(path))
    return null;
  let url: URL;
  try {
    url = new URL(path, HERE);
  } catch {
    return null;
  }
  if (url.origin !== HERE || url.pathname.startsWith('//')) return null;
  // Neither the sign-in itself nor an address of the API, which is not a screen.
  if (/^\/(login|api)(\/|$)/.test(url.pathname)) return null;
  return url.pathname + url.search + url.hash;
}

/** The address of a sign-in screen that keeps where to go at the end of it. */
export function withReturn(path: string, returnTo: string | null): string {
  if (!returnTo) return path;
  return `${path}${path.includes('?') ? '&' : '?'}${new URLSearchParams({ returnTo })}`;
}

/** The sign-in, which comes back to `from`. Home is where it leads anyway. */
export const loginHref = (from: string) =>
  withReturn('/login', from === '/' || from === appHome ? null : from);
