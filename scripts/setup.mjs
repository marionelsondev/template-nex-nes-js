// `pnpm run setup [--name "Meu Produto"]`: writes .env with secrets of its own and, with a name,
// turns the template into a product.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

const file = (path) => new URL(`../${path}`, import.meta.url);
let values;
try {
  // `pnpm run setup -- --name X` also delivers the `--`.
  const args = process.argv.slice(2).filter((arg) => arg !== '--');
  ({ values } = parseArgs({ args, options: { name: { type: 'string' } } }));
} catch {
  console.error('Uso: pnpm run setup [--name "Meu Produto"]');
  process.exit(1);
}

if (existsSync(file('.env'))) {
  console.log('.env já existe: mantido como está.');
} else {
  const content = readFileSync(file('.env.example'), 'utf8').replaceAll(
    '<random>',
    (_match, at, all) =>
      // The comment at the top names the mark.
      all.lastIndexOf('#', at) > all.lastIndexOf('\n', at)
        ? '<random>'
        : randomBytes(32).toString('base64url'),
  );
  const defined = Object.fromEntries(
    [...content.matchAll(/^([A-Z_]+)=(.*)$/gm)].map(([, key, value]) => [key, value]),
  );
  // `node --env-file` and Docker do not expand references, so they are written in full.
  writeFileSync(
    file('.env'),
    content.replace(/\$\{([A-Z_]+)\}/g, (_match, key) => defined[key] ?? ''),
    { mode: 0o600 },
  );
  console.log('.env criado, com segredos próprios desta instalação.');
}

const name = values.name?.normalize('NFC').trim();
if (name) {
  if (name.length > 60 || /[^\p{L}\p{N} ._-]/u.test(name)) {
    console.error('Use até 60 letras, números, espaços, ponto, hífen ou sublinhado.');
    process.exit(1);
  }
  const slug = name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/[^\w-]|^-+|-+$/g, '')
    .toLowerCase();
  const edit = (path, change) =>
    writeFileSync(file(path), change(readFileSync(file(path), 'utf8')));
  edit('packages/shared/src/brand.ts', (text) => text.replace(/name: '[^']*'/, `name: '${name}'`));
  edit('package.json', (text) => text.replace(/"name": "[^"]*"/, `"name": "${slug || 'app'}"`));
  // In quotes: YAML would read a product called 2048 as a number.
  edit('docker-compose.yml', (text) => text.replace(/^name: .*$/m, `name: '${slug || 'app'}'`));
  console.log(`Nome do produto: ${name}.`);
}
console.log('Próximos passos: pnpm db (em um terminal), pnpm db:migrate e pnpm dev.');
