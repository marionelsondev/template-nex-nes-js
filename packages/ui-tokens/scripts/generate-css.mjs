// Generates dist/tokens.css from the values in TypeScript already compiled (dist/index.js).
// Run after `tsc` in the script `build'.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildTokensCss } from '../dist/index.js';

const distDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
await mkdir(distDir, { recursive: true });
await writeFile(path.join(distDir, 'tokens.css'), buildTokensCss(), 'utf8');
console.log('dist/tokens.css gerado');
