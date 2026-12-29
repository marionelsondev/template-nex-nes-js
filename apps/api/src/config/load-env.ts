import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

/** Reads the `.env` of the root in development. What the environment already defines wins. */
export function loadRootEnv(): void {
  if (process.env.NODE_ENV === 'production') return;
  let content: string;
  try {
    content = readFileSync(new URL('../../../../.env', import.meta.url), 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return;
    throw error;
  }
  for (const [key, value] of Object.entries(parseEnv(content))) process.env[key] ??= value;
}
