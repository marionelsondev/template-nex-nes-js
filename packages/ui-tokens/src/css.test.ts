import { describe, expect, it } from 'vitest';
import { buildTokensCss, colorVar } from './css.js';
import { details, lightDetails } from './details.js';
import { phoneQuery } from './layout.js';
import { lightPalette, palette, paletteNames } from './palette.js';
import { stageTones } from './stage-tones.js';
import { lightStates, states, stateNames } from './states.js';
import { phoneTypeScale, typeScale } from './typography.js';

const css = buildTokensCss();
const base = css.split(':root[data-theme=')[0]!;

describe('CSS generated from tokens', () => {
  it('declares each palette token once, as a theme variable of Tailwind', () => {
    for (const name of paletteNames) {
      const kebab = name.replace(/([A-Z])/g, '-$1').toLowerCase();
      const matches = base.match(new RegExp(`^ {2}--color-${kebab}: ${palette[name]};$`, 'gm'));
      expect(matches, name).toHaveLength(1);
    }
  });

  it('declares text and background of each state', () => {
    for (const name of stateNames) {
      const kebab = name.replace(/([A-Z])/g, '-$1').toLowerCase();
      expect(css).toContain(`--color-state-${kebab}: ${states[name].text};`);
      expect(css).toContain(`--color-state-${kebab}-bg: ${states[name].bg};`);
    }
  });

  it('declares the details of the lists and records in each theme', () => {
    const light = css.split(':root[data-theme="light"] {')[1]!.split('}')[0]!;
    expect(base).toContain(`--color-menu-active: ${details.menuActive};`);
    expect(light).toContain(`--color-menu-active: ${lightDetails.menuActive};`);
    expect(base).toContain('--color-tint-soft: rgb(238 238 236 / 0.05);');
    expect(light).toContain('--color-tint-soft: rgb(32 32 32 / 0.04);');
    expect(light).toContain(`--color-bar: ${details.bar};`);
    expect(base).toContain('--radius-cell: 5px;');
    expect(base).toContain('--font-weight-title: 550;');
    expect(css).toContain('--shadow-tab: var(--elevation-tab);');
  });

  it('only contains hexadecimals coming from the palette, states, stages or details', () => {
    const known = new Set<string>([
      ...Object.values(palette),
      ...Object.values(lightPalette),
      ...Object.values(details),
      ...Object.values(lightDetails),
      ...Object.values(lightStates).flatMap(({ text, bg }) => [text, bg]),
      ...stateNames.flatMap((name) => [states[name].text, states[name].bg]),
      ...Object.values(stageTones('dark')),
      ...Object.values(stageTones('light')),
    ]);
    const found = css.match(/#[0-9a-fA-F]{3,8}\b/g) ?? [];
    expect(found.length).toBeGreaterThan(0);
    for (const hex of found) expect(known.has(hex), hex).toBe(true);
  });

  it('applies the same colors, states and shadows in manual and automatic light', () => {
    expect(css).toContain('color-scheme: dark;');
    const manual = css.split(':root[data-theme="light"] {')[1]!.split('}')[0]!;
    expect(css).toContain('@media (prefers-color-scheme: light) {');
    const automatic = css
      .split(':root:not([data-theme], [data-system-theme]) {')[1]!
      .split('}')[0]!;
    expect(automatic.trim().replaceAll('    ', '  ')).toEqual(manual.trim());
    expect(css.split('.theme-light {')[1]!.split('}')[0]).toBe(manual);
    expect(manual).toContain('color-scheme: light;');
    expect(manual).toContain('--color-ink: #202020;');
    expect(manual).toContain('--color-surface-canvas: #F9F9F9;');
    expect(manual).toContain('--color-state-error-bg: #FEEAED;');
    expect(base).toContain('--shadow-panel: var(--elevation-panel);');
    expect(manual).toContain('--elevation-panel: 0 4px 12px rgb(0 0 0 / 8%);');
  });

  it('connects shadcn/ui theme to the tokens by name', () => {
    expect(css).not.toContain('.dark');
    expect(css).toContain('--primary: var(--color-primary);');
    expect(css).toContain('--background: var(--color-surface-canvas);');
    expect(css).toContain('--destructive: var(--color-state-error);');
    expect(css).toContain('--ring: var(--color-support);');
  });

  it('takes the typographical scale to Tailwind in rem', () => {
    expect(css).toContain(`--text-h1: ${typeScale.h1.size / 16}rem;`);
    expect(css).toContain('--text-h1--font-weight: 600;');
    expect(css).toContain("--font-sans: 'FT Polar', SF Pro, var(--font-inter)");
    expect(css).toContain('--radius-xl: 16px;');
    expect(css).toContain('--radius-2xl: 24px;');
    expect(css).toContain('--text-sm: 0.8125rem;');
  });

  it('maintains the interface text scale in all desktop widths', () => {
    for (const name of ['sm', 'body', 'small']) {
      expect(css).toContain(`--text-${name}: 0.8125rem;`);
      expect(css).toContain(`--text-${name}--line-height: 1.1375rem;`);
    }
    for (const name of ['caption', 'xs']) {
      expect(css).toContain(`--text-${name}: 0.75rem;`);
      expect(css).toContain(`--text-${name}--line-height: 1.05rem;`);
    }
    const scaled = [...css.matchAll(/@media ([^{]*?) \{\s*:root \{[^}]*--text-/g)].map((m) => m[1]);
    expect(scaled).toEqual([phoneQuery]);
  });

  it('enlarges the same text classes on a telephone, and offers the phone variant', () => {
    const phone = css.split('@custom-variant phone {')[1]!;
    expect(phone).toContain(`@media ${phoneQuery} {\n    @slot;`);
    expect(phone).toContain(`--text-sm: ${phoneTypeScale.small.size / 16}rem;`);
    expect(phone).toContain(`--text-h1: ${phoneTypeScale.h1.size / 16}rem;`);
    for (const { size } of Object.values(phoneTypeScale)) expect(size).toBeGreaterThanOrEqual(12);
  });

  it('does not declare the same color variable twice (evita cycle with shadcn/ui theme)', () => {
    const declared = [...base.matchAll(/^ {2}(--color-[a-z0-9-]+):/gm)].map((match) => match[1]);
    expect(new Set(declared).size).toBe(declared.length);
  });

  it('is deterministic', () => {
    expect(buildTokensCss()).toBe(css);
  });

  it('colorVar points to the token variable', () => {
    expect(colorVar('surfaceCanvas')).toBe('var(--color-surface-canvas)');
  });
});
