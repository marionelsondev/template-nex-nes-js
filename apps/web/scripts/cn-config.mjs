import { buildTokensCss } from '@app/ui-tokens';

/**
 * Names that the theme generated from `@app/ui-tokens` declares with the given prefix
 * (`--text-caption`, `--radius-pill`, `--shadow-popover`), without the derivative properties of the
 * text (`--text-caption--line-height`...). Without them `text-caption` would be read as a color, and
 * `text-caption text-state-today` would lose the size.
 */
function themeNames(prefix) {
  const declaration = new RegExp(String.raw`^\s+--${prefix}-([a-z0-9-]+):`, 'gm');
  const names = [...buildTokensCss().matchAll(declaration)]
    .map((match) => match[1])
    .filter((name) => !/--(line-height|font-weight|letter-spacing)$/.test(name));
  return [...new Set(names)];
}

const config = {
  extend: {
    theme: {
      text: themeNames('text'),
      radius: themeNames('radius'),
      shadow: themeNames('shadow'),
      'font-weight': themeNames('font-weight'),
    },
  },
};

export default config;
