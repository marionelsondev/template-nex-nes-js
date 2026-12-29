import { expect, it } from 'vitest';
import { loginHref, returnPath, withReturn } from './access';

it('only comes back to a screen of this app', () => {
  expect(returnPath('/tasks?open=t1#a')).toBe('/tasks?open=t1#a');
  expect(returnPath('/oauth/consent?request=a-1')).toBe('/oauth/consent?request=a-1');
  expect(returnPath('/records/../tasks')).toBe('/tasks');
  for (const path of [
    'https://example.com',
    'tasks',
    '//example.com',
    '///example.com',
    '/\\example.com',
    '/tasks\\a',
    '/\t/example.com',
    '/\n/example.com',
    '/.//example.com',
    '/a/..//example.com',
    '/login',
    '/login?returnTo=/tasks',
    '/a/../login',
    '/api/auth/provider/google/start?purpose=link',
    'javascript:alert(1)',
    `/${'a'.repeat(2000)}`,
    '',
    null,
  ])
    expect(returnPath(path), String(path)).toBeNull();
});

it('the address of the sign-in says where to come back to', () => {
  expect(loginHref('/home')).toBe('/login');
  expect(
    new URLSearchParams(loginHref('/oauth/consent?request=a-1').split('?')[1]).get('returnTo'),
  ).toBe('/oauth/consent?request=a-1');
});

it('the other screens of the sign-in keep where to come back to', () => {
  expect(withReturn('/sign-up', null)).toBe('/sign-up');
  expect(withReturn('/sign-up', '/invite')).toBe('/sign-up?returnTo=%2Finvite');
  expect(withReturn('/login?passwordChanged=1', '/invite')).toBe(
    '/login?passwordChanged=1&returnTo=%2Finvite',
  );
});
