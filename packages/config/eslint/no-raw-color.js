/**
 * Rule `app/no-raw-color`: literal color refusal in components and pages (spec
 * `visual-identity`, scenario 'Component uses token'). All color comes from a token of
 * `packages/ui-tokens`, by name: classes of the theme (`bg-primary`, `text-state-overdue`) or
 * `var(-color-...)`. What the rule accuses, in string text, template and attribute JSX: - color
 * hexadecimal (`#40528D`, `#fff`, `bg-[#40528d]`, `fill="#fff"`); - literal color function
 * (`rgb()`, `rgba()`, `hsl()`, `hmla()`, `hhb()`, 'lab()`, `lch(), `oklab()`, 'oklch()`, `oklch(),
 * 'color()`). What she misses on purpose: `var(--...)`, `color-mix(...)` with variables, common
 * text with "#" (e.g. "Request #1234", "#main-content") and import paths. A hexadecimal with 3 or
 * 4 digits only houses (`#123`, `#2026`) is treated as text, not as color. Exceptions are from the
 * configuration file, not the rule: the 'ui-tokens' package and tests that check values are out of
 * reach (see 'slint.config.mjs' on the web).
 */

const HEX = /(?<![\w&#])#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})(?![\w-])/g;
const COLOR_FUNCTION = /(?<![\w-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i;

/** 3 or 4 digit hexadecimal without any letter (a-f) is number or text, not color. */
function isRealHex(digits) {
  if (digits.length <= 4 && /^\d+$/.test(digits)) return false;
  return true;
}

/** @param {string} text */
function findRawColor(text) {
  for (const match of text.matchAll(HEX)) {
    if (isRealHex(match[1])) return match[0];
  }
  const fn = COLOR_FUNCTION.exec(text);
  if (fn) return fn[0];
  return null;
}

/** @type {import('eslint').Rule.RuleModule} */
export const noRawColor = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Recusa hexadecimal e funções de cor literais em componentes: use um token de ui-tokens por nome',
    },
    schema: [],
    messages: {
      rawColor:
        'Cor solta "{{found}}" no componente. Use um token da paleta por nome (ex.: bg-primary, text-ink-muted, border-line, var(--color-primary)).',
    },
  },
  create(context) {
    /** @param {import('estree').Node} node @param {string | null | undefined} text */
    function check(node, text) {
      if (typeof text !== 'string') return;
      const found = findRawColor(text);
      if (found) context.report({ node, messageId: 'rawColor', data: { found } });
    }

    return {
      Literal(node) {
        const parent = node.parent;
        if (
          parent &&
          (parent.type === 'ImportDeclaration' ||
            parent.type === 'ExportNamedDeclaration' ||
            parent.type === 'ExportAllDeclaration') &&
          parent.source === node
        ) {
          return;
        }
        if (typeof node.value === 'string') check(node, node.value);
      },
      TemplateElement(node) {
        check(node, node.value.cooked ?? node.value.raw);
      },
    };
  },
};

/** Local plugin for flat config: `plugins: { app: plugin }`. */
export const plugin = {
  meta: { name: 'app' },
  rules: { 'no-raw-color': noRawColor },
};

/**
 * Flat config block connecting the rule. `files` and `ignores` are from whom you use, because the
 * exception (tests, ui-tokens) is package decision. @param{files: string[]; ignores?: string[] }}
 * options @returns {import('eslint').Linter.Config}
 */
export function noRawColorConfig({ files, ignores = [] }) {
  return {
    files,
    ignores,
    plugins: { app: plugin },
    rules: { 'app/no-raw-color': 'error' },
  };
}
