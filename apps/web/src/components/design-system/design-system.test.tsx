import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import DesignSystemPage from '@/app/design-system/page';
import { renderInApp } from '@/test/render';
import { importLine, library, type LibraryEntry, type LibraryKey } from './library';
import { breakpoints, curves, durations, iconSizes, iconStroke } from './measures';
import { sectionIds } from './sections';
import { colors } from './tokens';

const components = path.resolve(import.meta.dirname, '..');
const read = (file: string) => readFileSync(file, 'utf8');
const entries = Object.entries(library) as [LibraryKey, LibraryEntry][];

/** What a file gives to the others and is drawn or is a hook. */
function exportsOf(code: string): string[] {
  const direct = [...code.matchAll(/^export (?:const|function) (\w+)/gm)].map((match) => match[1]!);
  const listed = [...code.matchAll(/^export \{([^}]*)\}/gm)]
    .flatMap((match) => match[1]!.split(','))
    .map((name) => name.trim())
    .filter((name) => name && !name.startsWith('type '));
  return [...direct, ...listed].filter((name) => /^(use)?[A-Z][a-z]/.test(name));
}
const listedFrom = (from: string) =>
  entries.filter(([, entry]) => entry.from === from).flatMap(([, { names }]) => names);

/** Whole screens, and pieces of a component that is on the page, which nobody else imports. */
const INTERNAL = [
  'layout/search-entries',
  'screens/insights/deliveries-chart',
  'screens/insights/insights-screen',
];

const files = (folder: string) =>
  readdirSync(path.join(components, folder))
    .filter((name) => name.endsWith('.tsx') && !name.endsWith('.test.tsx'))
    .map((name) => `${folder}/${name.slice(0, -4)}`)
    .filter((name) => !INTERNAL.includes(name));

describe('the library and the page', () => {
  it.each([...files('ui'), ...files('base'), ...files('layout'), ...files('screens/insights')])(
    '%s is listed whole',
    (from) => {
      expect(listedFrom(from)).toEqual(
        expect.arrayContaining(exportsOf(read(path.join(components, `${from}.tsx`)))),
      );
    },
  );

  it.each(['fields', 'table', 'board', 'filters', 'editor'])('%s is listed whole', (from) => {
    expect(listedFrom(from)).toEqual(
      expect.arrayContaining(exportsOf(read(path.join(components, from, 'index.ts')))),
    );
  });

  it.each(entries)('%s can be imported as the page says', (_, { from, names }) => {
    const file = [`${from}.tsx`, `${from}/index.ts`]
      .map((name) => path.join(components, name))
      .find((name) => existsSync(name));
    expect(file, from).toBeDefined();
    for (const name of names) expect(read(file!)).toMatch(new RegExp(`\\b${name}\\b`));
  });
});

describe('the page', () => {
  beforeAll(() => {
    window.matchMedia ??= vi.fn(() => ({ matches: false }) as MediaQueryList);
  });

  it('shows every component, color and section, and copies an import', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', Object.assign(navigator, { clipboard: { writeText } }));
    const { container } = renderInApp(<DesignSystemPage />);
    const shown = (attribute: string) =>
      new Set(
        [...container.querySelectorAll(`[${attribute}]`)].map((one) => one.getAttribute(attribute)),
      );
    const missing = (wanted: string[], attribute: string) =>
      wanted.filter((one) => !shown(attribute).has(one));

    expect(missing(Object.keys(library), 'data-library')).toEqual([]);
    expect(missing([...sectionIds], 'id')).toEqual([]);
    const names = colors.map(({ name }) => name);
    expect(missing(names, 'data-token')).toEqual([]);

    fireEvent.click(screen.getByText(importLine('button')));
    expect(writeText).toHaveBeenCalledWith(importLine('button'));
    await waitFor(() => expect(screen.getByText('Copiado: import')).toBeInTheDocument());
  });
});

describe('the measures that no token names', () => {
  const folders = ['ui', 'base', 'layout', 'table', 'board', 'filters', 'fields', 'editor'];
  const code = folders
    .flatMap((folder) =>
      (readdirSync(path.join(components, folder), { recursive: true }) as string[])
        .filter((name) => /\.(tsx|css)$/.test(name) && !name.includes('.test'))
        .map((name) => read(path.join(components, folder, name))),
    )
    .join('\n');
  const styles = ['globals.css', 'phone.css']
    .map((name) => read(path.join(components, '../app', name)))
    .join('\n');
  const sorted = (values: number[]) => [...new Set(values)].sort((one, other) => one - other);

  it('durations', () => {
    const inClasses = [...code.matchAll(/\bduration-\[?(\d+)/g)];
    // Not the second time of a transition, which is a delay.
    const inStyles = [...`${styles}\n${code}`.matchAll(/(?<!(?:ease-out|linear) )\b(\d+)ms\b/g)];
    const used = [...inClasses, ...inStyles].map((match) => Number(match[1]));
    // 1 ms is how a sheet does not move for who asked for that.
    expect(durations.map(({ ms }) => ms)).toEqual(sorted(used.filter((ms) => ms > 1)));
  });

  it('curves', () => {
    const plain = (value: string) => value.replace(/\s|\b0(?=\.)/g, '');
    const used = `${styles}\n${code}`.match(/cubic-bezier\([^)]*\)/g)!.map(plain);
    const listed = curves.map(({ value }) => plain(value));
    expect(listed).toEqual(expect.arrayContaining(used));
    for (const { value } of curves.filter((curve) => curve.value.startsWith('ease')))
      expect(`${styles}\n${code}`).toContain(value);
  });

  it('widths', () => {
    const used = [
      ...code.matchAll(/[\s'"`](?:max-)?(phone|pointer-coarse|sm|md|lg|xl|2xl):[a-z*[-]/g),
    ].map((match) => `${match[1]}:`);
    const listed = breakpoints.map(({ name }) => name);
    expect([...new Set(used)].filter((name) => !listed.includes(name))).toEqual([]);
  });

  it('icons', () => {
    expect(styles).toContain(`stroke-width: ${iconStroke};`);
    for (const { px } of iconSizes) expect(code).toContain(`size-${px / 4}`);
  });
});
