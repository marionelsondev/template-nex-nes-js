import { expect, it } from 'vitest';
import { readPieces } from './note-reader';

const opens = (href: string) =>
  readPieces(`[a](<${href}>)`, true).some((piece) => typeof piece === 'object');

it('a link of a note opens a site, an e-mail or a screen of this app, and nothing else', () => {
  for (const href of ['https://example.com', 'mailto:a@example.com', '/', '/board?open=p1#a'])
    expect(opens(href), href).toBe(true);
  for (const href of [
    'javascript:alert(1)',
    ' javascript:alert(1)',
    'data:text/html,a',
    '//example.com',
    '/api/auth/options',
    // The browser reads both as `//example.com`.
    '/\\example.com',
    '/\t/example.com',
  ])
    expect(opens(href), href).toBe(false);
});
