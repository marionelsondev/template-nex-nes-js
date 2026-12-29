// node age-sign-in.mjs <file with the address of the database> <e-mail>
import { readFile } from 'node:fs/promises';
import { run } from '../../scripts/postgres.mjs';

const [file, email] = process.argv.slice(2);
const { rowCount } = await run(
  { connectionString: await readFile(file, 'utf8') },
  `UPDATE sessions SET authenticated_at = authenticated_at - interval '11 minutes'
   WHERE user_id = (SELECT id FROM users WHERE email = $1)`,
  [email],
);
if (!rowCount) throw new Error(`No session of ${email}`);
