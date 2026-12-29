import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { Public, SessionOnly } from '../../src/access/decorators.js';
import { type Browser, createTenant, createTestApp, signUp, type TestApp } from '../support/app.js';
import { callRoute, expressRoutes, outcome, type Route, routesOf } from '../support/routes.js';

/** Open to anybody, without an account. Adding a line here is a decision, never a way to go green. */
const PUBLIC = [
  'GET /.well-known/oauth-authorization-server',
  'GET /.well-known/oauth-protected-resource',
  'GET /api/auth/options',
  'GET /api/auth/provider/:id/callback',
  'GET /api/auth/provider/:id/start',
  'GET /api/health',
  'GET /api/oauth/authorize',
  'POST /api/auth/mfa',
  'POST /api/auth/password/forgot',
  'POST /api/auth/password/reset',
  'POST /api/auth/resend',
  'POST /api/auth/sign-in',
  'POST /api/auth/sign-out',
  'POST /api/auth/sign-up',
  'POST /api/auth/sign-up/confirm',
  'POST /api/invitations/preview',
  'POST /api/oauth/introspect',
  'POST /api/oauth/par',
  'POST /api/oauth/revoke',
  'POST /api/oauth/token',
];

let app: TestApp;
let routes: Route[];
let owner: Browser;

beforeAll(async () => {
  app = await createTestApp();
  routes = routesOf(app.nest);
  owner = app.browser();
  await signUp(app, owner, 'Ana', 'ana@example.com');
  await createTenant(owner, 'Uma');
});

afterAll(() => app?.close());

it('finds every route that Express answers', () => {
  expect(routes.map(({ name }) => name).sort()).toEqual(expressRoutes(app.nest).sort());
});

it('has exactly one access decorator in every route', () => {
  expect(routes.filter(({ access }) => access.length !== 1)).toEqual([]);
});

it('refuses a second access decorator, which would replace the first one in silence', () => {
  const twice = () => {
    class Controller {
      @Public()
      @SessionOnly()
      route() {}
    }
    return Controller;
  };
  expect(twice).toThrow('More than one access decorator in route');
});

it('is public only where this file says so', () => {
  const open = routes.filter(({ access }) => access.some(({ kind }) => kind === 'public'));
  expect(open.map(({ name }) => name).sort()).toEqual(PUBLIC);
});

it('answers 401 without a session in every other route', async () => {
  const closed = routes.filter(({ name }) => !PUBLIC.includes(name));
  const answers = await Promise.all(
    closed.map(async ({ name }) => [
      name,
      outcome(await callRoute(app.browser(), name, randomUUID())),
    ]),
  );
  expect(answers).toEqual(closed.map(({ name }) => [name, '401 unauthenticated']));
});

it('asks for a recent proof of identity in every route that docs/api.md marks with SU', async () => {
  const docs = await readFile(new URL('../../../../docs/api.md', import.meta.url), 'utf8');
  const marked = [...docs.matchAll(/`((?:GET|POST|PATCH|DELETE) \/api\/[^`]+)` SU\b/g)].map(
    ([, name = '']) => name,
  );
  expect(marked).not.toEqual([]);
  expect(routes.flatMap(({ name, stepUp }) => (stepUp ? name : [])).sort()).toEqual(marked.sort());

  await app.sql(`UPDATE sessions SET authenticated_at = now() - interval '9 minutes'`);
  expect(outcome(await owner.patch('/api/tenant', { name: 'Outra' }))).toBe('200');
  await app.sql(`UPDATE sessions SET authenticated_at = now() - interval '11 minutes'`);
  const answers = await Promise.all(
    marked.map(async (name) => [name, outcome(await callRoute(owner, name, randomUUID()))]),
  );
  expect(answers).toEqual(marked.map((name) => [name, '403 reauthentication_required']));
});
