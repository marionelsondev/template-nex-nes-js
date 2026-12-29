// Next.js with the .env of the root, equal in Windows, macOS and Linux. `dev` and `start` use the port
// of WEB_PORT (default 3400).
// Use: node --env-file-if-exists=../../.env scripts/next.mjs <dev|build|start>
// Node keeps a variable that already exists over the one of the file: the tests and Docker pass theirs.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const nextBin = require.resolve('next/dist/bin/next');

const [command, ...rest] = process.argv.slice(2);
if (!command) {
  console.error('Uso: node scripts/next.mjs <dev|build|start> [argumentos]');
  process.exit(1);
}

const port = command === 'build' ? [] : ['--port', process.env.WEB_PORT ?? '3400'];
const child = spawn(process.execPath, [nextBin, command, ...port, ...rest], {
  stdio: 'inherit',
  // The NODE_ENV of the file is the one of the API: with `development`, a build breaks.
  env: { ...process.env, NODE_ENV: command === 'dev' ? 'development' : 'production' },
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => child.kill(signal));
}
child.on('exit', (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
