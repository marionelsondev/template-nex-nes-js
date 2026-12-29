import { buildTokensCss } from '@app/ui-tokens';

export const kebab = (name: string) => name.replace(/([A-Z])/g, '-$1').toLowerCase();

/** `--color-*` of a block of the generated CSS, without the prefix. */
function colorsIn(css: string, block: string): Map<string, string> {
  const body = css.split(`${block} {`)[1]!.split('}')[0]!;
  return new Map([...body.matchAll(/--color-([a-z0-9-]+): ([^;]+);/g)].map((m) => [m[1]!, m[2]!]));
}

export interface TokenColor {
  /** As in `bg-<name>` and `var(--color-<name>)`. */
  name: string;
  light: string;
  dark: string;
}

const css = buildTokensCss();
const light = colorsIn(css, '.theme-light');

/** Every color of the theme, as the CSS of the app has it. */
export const colors: readonly TokenColor[] = [...colorsIn(css, '@theme static')]
  .filter(([, value]) => value !== 'initial')
  .map(([name, dark]) => ({ name, dark, light: light.get(name)! }));

export function colorOf(name: string): TokenColor {
  const color = colors.find((one) => one.name === name);
  if (!color) throw new Error(`Unknown color token: ${name}`);
  return color;
}
