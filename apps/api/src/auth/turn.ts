import type { AuthTx } from '../database/clients.js';

/**
 * One change at a time in the ways this person has to enter, until the transaction ends. Who creates a
 * session reads the proof again after this: a password takes long to verify, and may have been
 * replaced meanwhile. `NO KEY` does not block a row that only points to the person.
 */
export async function lockPerson(tx: AuthTx, userId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR NO KEY UPDATE`;
}
