const BASE = 'http://return.invalid';

/** Only a path of this site. Anything else (another host, `//host`, `/\host`) becomes the start page. */
export function safeReturnTo(value: unknown, fallback = '/'): string {
  if (typeof value !== 'string' || value.length > 2000 || !/^\/(?![/\\])/.test(value))
    return fallback;
  if (/[\\\p{Cc}]/u.test(value)) return fallback;
  let url: URL;
  try {
    url = new URL(value, BASE);
  } catch {
    return fallback;
  }
  // `/./` + `/host` is read as `//host` after the browser removes the dots.
  if (url.origin !== BASE || url.pathname.startsWith('//')) return fallback;
  return url.pathname + url.search + url.hash;
}
