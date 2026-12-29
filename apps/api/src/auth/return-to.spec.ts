import { safeReturnTo } from './return-to.js';

describe('safeReturnTo', () => {
  it.each(['/', '/items?status=todo#top', '/oauth/consent?request=abc', '/a//b'])(
    'keeps %s',
    (path) => {
      expect(safeReturnTo(path)).toBe(path);
    },
  );

  it.each([
    'https://evil.example',
    '//evil.example',
    '///evil.example',
    '/\\evil.example',
    '\\\\evil.example',
    '/.//evil.example',
    '/..//evil.example',
    '/a/..//evil.example',
    '/%2e//evil.example',
    '/a/%2e%2e//evil.example',
    '/\t/evil.example',
    '/\n/evil.example',
    ' //evil.example',
    'javascript:alert(1)',
    'evil.example',
    '',
    `/${'a'.repeat(2000)}`,
    undefined,
    ['/items'],
  ])('answers the start page to %j', (value) => {
    expect(safeReturnTo(value, '/start')).toBe('/start');
  });

  it.each([
    '/%2F/evil.example',
    '/%5Cevil.example',
    '/%09/evil.example',
    '/@evil.example',
    '/. /x',
  ])('stays in this site with %s', (value) => {
    const path = safeReturnTo(value);
    expect(new URL(path, 'https://app.example').origin).toBe('https://app.example');
  });
});
