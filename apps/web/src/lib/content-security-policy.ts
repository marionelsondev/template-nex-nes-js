/**
 * What a page may load: everything comes from our own address, the API included. A script only runs
 * with the nonce of the request, or when one that has it loads it ('strict-dynamic').
 */
export function contentSecurityPolicy({
  nonce,
  development,
}: {
  nonce: string;
  /** React needs 'eval' for its errors, and `next dev` reloads through a WebSocket. */
  development: boolean;
}): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ''}`,
    // React writes `style` attributes, which take no nonce.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${development ? ' ws:' : ''}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}
