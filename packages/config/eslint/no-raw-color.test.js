import { RuleTester } from 'eslint';
import { afterAll, describe, it } from 'vitest';
import { noRawColor } from './no-raw-color.js';

// RuleTester uses description; here they come from Vitest (without globals).
RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;
RuleTester.afterAll = afterAll;

const tester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2024,
    sourceType: 'module',
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
});

// Scenario "Component uses token": the rule accuses loose hexadecimal in a component and lets pass
// the component that uses token by name.
tester.run('app/no-raw-color (Componente usa token)', noRawColor, {
  valid: [
    // tokens by name: theme classes and variables
    { code: 'const a = <div className="bg-primary text-ink-muted border-line" />;' },
    { code: 'const a = <div className={cn("bg-state-overdue-bg", "text-state-overdue")} />;' },
    { code: 'const a = <div style={{ backgroundColor: "var(--color-primary)" }} />;' },
    {
      code: 'const a = <div className="hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)]" />;',
    },
    { code: 'const a = `bg-${tone}`;' },
    // common text with "#" and numbers are not color
    { code: 'const a = "Pedido #1234";' },
    { code: 'const a = "Item #123 da lista";' },
    { code: 'const a = <a href="#main-content">Pular</a>;' },
    { code: 'const a = "/records#filtros";' },
    { code: 'const a = "&#xA0;";' },
    // Import paths are never color
    { code: 'import tokens from "#abc123";' },
    { code: 'export * from "#fff";' },
    // object keys and identifiers are not color text
    { code: 'const a = { fff: 1 };' },
  ],
  invalid: [
    {
      code: 'const a = <div className="bg-[#40528D] p-2" />;',
      errors: [{ messageId: 'rawColor', data: { found: '#40528D' } }],
    },
    {
      code: 'const a = <div className="text-[#fff]" />;',
      errors: [{ messageId: 'rawColor', data: { found: '#fff' } }],
    },
    {
      code: 'const a = <svg fill="#2D8647" />;',
      errors: [{ messageId: 'rawColor', data: { found: '#2D8647' } }],
    },
    {
      code: 'const color = "#abc";',
      errors: [{ messageId: 'rawColor', data: { found: '#abc' } }],
    },
    {
      code: 'const color = "#40528D80";',
      errors: [{ messageId: 'rawColor', data: { found: '#40528D80' } }],
    },
    {
      code: 'const a = <div style={{ boxShadow: "0 0 0 1px #E3E6EE" }} />;',
      errors: [{ messageId: 'rawColor', data: { found: '#E3E6EE' } }],
    },
    {
      code: 'const a = `border-[#CBD0DC] ${x}`;',
      errors: [{ messageId: 'rawColor', data: { found: '#CBD0DC' } }],
    },
    {
      code: 'const a = <div className="bg-[rgb(64,82,141)]" />;',
      errors: [{ messageId: 'rawColor', data: { found: 'rgb(' } }],
    },
    {
      code: 'const a = <div style={{ color: "rgba(23, 27, 46, 0.5)" }} />;',
      errors: [{ messageId: 'rawColor', data: { found: 'rgba(' } }],
    },
    {
      code: 'const a = <div className="text-[hsl(220_38%_40%)]" />;',
      errors: [{ messageId: 'rawColor', data: { found: 'hsl(' } }],
    },
    {
      code: 'const a = "oklch(0.5 0.1 250)";',
      errors: [{ messageId: 'rawColor', data: { found: 'oklch(' } }],
    },
  ],
});
