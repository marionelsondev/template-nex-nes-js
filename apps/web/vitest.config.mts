import { createRequire } from 'node:module';
import path from 'node:path';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * The calendar takes its languages from one file that loads the ninety of date-fns, 1.5 s in each
 * test file that opens it: here that file has only two of them, the real ones.
 */
function calendarLocales(): Plugin {
  const name = 'date-fns/locale';
  const fromCalendar = createRequire(createRequire(import.meta.url).resolve('react-day-picker'));
  const folder = path.dirname(fromCalendar.resolve('date-fns/package.json'));
  const file = (locale: string) => JSON.stringify(path.join(folder, 'locale', `${locale}.js`));
  return {
    name: 'calendar-locales',
    enforce: 'pre',
    resolveId: (id) => (id === name ? `\0${name}` : null),
    load: (id) =>
      id === `\0${name}` ? `export * from ${file('en-US')}; export * from ${file('pt-BR')};` : null,
  };
}

// Web component testing: Vitest + Testing Library in jsdom. Only display: the rules are
// tested in the API.
export default defineConfig({
  plugins: [calendarLocales()],
  // Transforms JSX with the automatic runtime of React (Next does the same in 'next build').
  oxc: { jsx: { runtime: 'automatic' } },
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, 'src') },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: false,
    // Only what Vite reads goes through the plugin.
    server: { deps: { inline: ['react-day-picker'] } },
    restoreMocks: true,
    unstubGlobals: true,
    // Each test file runs in its process and pays to load jsdom (4 to 5 s on Windows), the
    // radix-ui barrel (2.5 s) and Testing Library. With the machine loaded, the first test of each
    // file passes the standard 5 s.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
