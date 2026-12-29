import { buildTokensCss } from '@app/ui-tokens';
import { expect, it } from 'vitest';
import { cn } from './utils';

/** Names of the theme (`--<prefix>-<name>`), without the derivative properties of the text. */
const themeNames = (prefix: string) =>
  [...buildTokensCss().matchAll(new RegExp(String.raw`^\s+--${prefix}-([a-z0-9-]+):`, 'gm'))]
    .map((match) => match[1]!)
    .filter((name) => !/--(line-height|font-weight|letter-spacing)$/.test(name));

// If it fails after a change in the tokens, run `pnpm tables`.
it('knows every size, radius and shadow of the tokens', () => {
  for (const name of themeNames('text')) {
    expect(cn(`text-${name}`, 'text-state-today'), name).toBe(`text-${name} text-state-today`);
    expect(cn('text-body', `text-${name}`), name).toBe(`text-${name}`);
  }
  for (const name of themeNames('radius'))
    expect(cn('rounded-sm', `rounded-${name}`), name).toBe(`rounded-${name}`);
  for (const name of themeNames('shadow'))
    expect(cn('shadow-sm', `shadow-${name}`), name).toBe(`shadow-${name}`);
});
