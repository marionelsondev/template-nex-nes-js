import { details, lightDetails } from './details.js';
import {
  lightScrim,
  lightShadows,
  lightFocusRing,
  scrim,
  focusRing,
  phoneQuery,
  radii,
  shadows,
  spacingUnit,
} from './layout.js';
import { lightPalette, palette, paletteNames, type PaletteName } from './palette.js';
import { stageTones } from './stage-tones.js';
import { lightStates, stateNames, states } from './states.js';
import { themeRoles, type ThemeRole } from './theme.js';
import {
  fontFamily,
  fontWeights,
  phoneTypeScale,
  typeScale,
  typeScaleNames,
  type TypeScaleName,
  type TextStyle,
} from './typography.js';

const kebab = (name: string) => name.replace(/([A-Z])/g, '-$1').toLowerCase();
const rem = (px: number) => `${+(px / 16).toFixed(4)}rem`;

/** `var(--color-<token>)` from a palette token, for styles in JS (graphics, samples). */
export function colorVar(name: PaletteName): string {
  return `var(--color-${kebab(name)})`;
}

const line = (name: string, value: string) => `  --${name}: ${value};`;

function appearance(light: boolean): string[] {
  const colors = light ? lightPalette : palette;
  const status = light ? lightStates : states;
  const fine = {
    ...(light ? lightDetails : details),
    ...stageTones(light ? 'light' : 'dark'),
  };
  const elevation = light ? lightShadows : shadows;
  const out = paletteNames.map((name) => line(`color-${kebab(name)}`, colors[name]));
  for (const name of stateNames) {
    out.push(line(`color-state-${kebab(name)}`, status[name].text));
    out.push(line(`color-state-${kebab(name)}-bg`, status[name].bg));
  }
  for (const [name, value] of Object.entries(fine)) out.push(line(`color-${kebab(name)}`, value));
  out.push(line('color-scrim', light ? lightScrim : scrim));

  for (const [name, value] of Object.entries(elevation)) out.push(line(`elevation-${name}`, value));
  out.push(line('elevation-focus', light ? lightFocusRing : focusRing));
  return out;
}

function textSize(name: TypeScaleName, style: Pick<TextStyle, 'size' | 'lineHeight'>): string[] {
  const { tailwind }: TextStyle = typeScale[name];
  const names = [`text-${kebab(name)}`];
  if (tailwind) names.push(`text-${tailwind}`);
  return names.flatMap((token) => [
    line(token, rem(style.size)),
    line(`${token}--line-height`, rem(style.lineHeight)),
  ]);
}

function themeBlock(): string[] {
  const out: string[] = ['@theme static {', '  --color-*: initial;', '  --text-*: initial;'];
  out.push('  --shadow-*: initial;', '  --radius-*: initial;', ...appearance(false));

  // Tailwind embut the values of shadows in the classes. The reference keeps the theme exchange
  // active.
  for (const name of [...Object.keys(shadows), 'focus']) {
    out.push(line(`shadow-${name}`, `var(--elevation-${name})`));
  }
  out.push(
    line('shadow-md', 'var(--elevation-popover)'),
    line('shadow-lg', 'var(--elevation-dialog)'),
  );

  for (const [name, value] of Object.entries(radii)) out.push(line(`radius-${name}`, `${value}px`));
  out.push(
    line('radius-2xl', `${radii.xxl}px`),
    line('radius-3xl', `${radii.xxl}px`),
    line('radius-4xl', `${radii.pill}px`),
  );

  out.push(line('font-weight-title', String(fontWeights.title)));
  out.push(line('spacing', rem(spacingUnit)));

  for (const name of typeScaleNames) {
    const style: TextStyle = typeScale[name];
    out.push(...textSize(name, style));
    // Weight and spacing only in the named styles: Tailwind alias (`text-sm`) does not force
    // weight.
    const custom = `text-${kebab(name)}`;
    out.push(line(`${custom}--font-weight`, String(style.weight)));
    if (style.letterSpacing !== undefined) {
      out.push(line(`${custom}--letter-spacing`, `${style.letterSpacing}em`));
    }
  }
  out.push(line('tracking-tight', `${typeScale.h1.letterSpacing}em`));
  out.push('}');
  return out;
}

const roleVar = (role: ThemeRole) => `--${role}`;

function inlineThemeBlock(): string[] {
  const fonts = [`'${fontFamily.sans}'`, ...fontFamily.fallback].join(', ');
  const out = [
    '@theme inline {',
    line('font-sans', fonts),
    line('font-mono', 'var(--font-space-mono), ui-monospace, monospace'),
    line('font-heading', 'var(--font-sans)'),
  ];
  for (const role of Object.keys(themeRoles) as ThemeRole[]) {
    // `primary` is already a palette token (`--color-primary`): declaring again would create a
    // cycle.
    if (paletteNames.some((name) => kebab(name) === role)) continue;
    out.push(line(`color-${role}`, `var(${roleVar(role)})`));
  }
  out.push(line('color-destructive', 'var(--destructive)'));
  out.push('}');
  return out;
}

function rootBlock(): string[] {
  const out = [':root {', '  color-scheme: dark;'];
  for (const [role, name] of Object.entries(themeRoles)) {
    out.push(line(role, `var(--color-${kebab(name)})`));
  }
  // `destructive` is the error tone (the same as "late" and "lost").
  out.push(line('destructive', 'var(--color-state-error)'));
  out.push(line('radius', `${radii.lg}px`));
  out.push('}');
  return out;
}

/** The `phone:` variant, and the text of the telephone in the same classes. */
function phoneBlock(): string[] {
  return [
    '@custom-variant phone {',
    `  @media ${phoneQuery} {`,
    '    @slot;',
    '  }',
    '}',
    '',
    `@media ${phoneQuery} {`,
    '  :root {',
    ...typeScaleNames
      .flatMap((name) => textSize(name, phoneTypeScale[name]))
      .map((declaration) => '  ' + declaration),
    '  }',
    '}',
  ];
}

/**
 * CSS of the tokens for Tailwind 4 and shadcn/ui, generated from the values in TypeScript:
 * palette, states, rays, shadows, typographical scale and theme. It is the only CSS with color
 * values; the components use the classes (`bg-primary`, `text-state-overdue`).
 */
export function buildTokensCss(): string {
  const light = ['  color-scheme: light;', ...appearance(true)];
  return (
    [
      '/* Generated by @app/ui-tokens (pnpm build). Edit the source values in src/. */',
      ...themeBlock(),
      '',
      ...inlineThemeBlock(),
      '',
      ...rootBlock(),
      '',
      ':root[data-system-theme="light"]:not([data-theme]),',
      ':root[data-theme="light"] {',
      ...light,
      '}',
      '',
      // A piece that is always light, such as the drawing of another company's white page.
      '.theme-light {',
      ...light,
      '}',
      '',
      '@media (prefers-color-scheme: light) {',
      '  :root:not([data-theme], [data-system-theme]) {',
      ...light.map((declaration) => '  ' + declaration),
      '  }',
      '}',
      '',
      ...phoneBlock(),
    ].join('\n') + '\n'
  );
}
