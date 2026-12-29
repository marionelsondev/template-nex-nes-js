import path from 'node:path';
import type { NextConfig } from 'next';

// Monorepo root (next runs with cwd in apps/web). Avoid multiple lockfile warning and let Next
// track workspace packages.
const monorepoRoot = path.resolve(process.cwd(), '../..');

// API address viewed by Next.js server. Rewrite is saved in build (`next build`):
// changing the variable only in the next start does not change the destination.
const apiInternalUrl = (
  process.env.API_INTERNAL_URL ?? `http://localhost:${process.env.API_PORT ?? '3401'}`
).replace(/\/+$/, '');

// Every answer of the web. The Content-Security-Policy and HSTS depend on the request and are in
// src/proxy.ts.
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Only the Docker image asks for the 'standalone' (NEXT_OUTPUT in Dockerfile). Outside it the
  // output is the normal, which is the one that `next start` waits.
  output: process.env.NEXT_OUTPUT === 'standalone' ? 'standalone' : undefined,
  outputFileTracingRoot: monorepoRoot,
  turbopack: { root: monorepoRoot },
  // Do not generate Next's automatic AGENTS.md.
  agentRules: false,
  // The round button of Next covers ours in any corner of the screen. Errors still show up.
  devIndicators: false,
  experimental: {
    // A route already opened is reused for a few minutes, instead of asking the server for the same
    // screen on every click: the data comes from the API, by the query client.
    staleTimes: { dynamic: 300, static: 300 },
    // Only for `next dev`: what was compiled goes to the disk instead of staying in memory.
    turbopackMemoryEviction: 'full',
  },
  headers() {
    return Promise.resolve([
      { source: '/:path*', headers: securityHeaders },
      {
        // src/proxy.ts skips these files. One that does not exist is answered with a page, which
        // would have no policy.
        source: '/:folder(fonts|brand|_next|\\.well-known)/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: "default-src 'none'; frame-ancestors 'none'" },
        ],
      },
      {
        // Without this the browser asks again for each of them on every opening.
        source: '/:folder(fonts|brand)/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=2592000' },
        ],
      },
    ]);
  },
  rewrites() {
    // The browser only talks to the web domain; Next forwards /api/* to the API, so the session
    // cookie is from the same domain and there is no CORS. The discovery documents of the
    // authorization server also live at the root of this domain.
    const discovery = [
      '/.well-known/oauth-authorization-server',
      '/.well-known/oauth-protected-resource',
    ].flatMap((source) => [source, `${source}/:path*`]);
    return Promise.resolve(
      ['/api/:path*', ...discovery].map((source) => ({
        source,
        destination: `${apiInternalUrl}${source}`,
      })),
    );
  },
};

export default nextConfig;
