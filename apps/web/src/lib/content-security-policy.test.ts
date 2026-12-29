import { expect, it } from 'vitest';
import { contentSecurityPolicy } from './content-security-policy';

it('in production only runs scripts with the nonce, and nothing from outside', () => {
  expect(contentSecurityPolicy({ nonce: 'abc', development: false }).split('; ')).toEqual([
    "default-src 'self'",
    "script-src 'self' 'nonce-abc' 'strict-dynamic'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ]);
});

it('in development allows what React and the reload need', () => {
  const policy = contentSecurityPolicy({ nonce: 'abc', development: true });
  expect(policy).toContain("'strict-dynamic' 'unsafe-eval'");
  expect(policy).toContain("connect-src 'self' ws:");
});
