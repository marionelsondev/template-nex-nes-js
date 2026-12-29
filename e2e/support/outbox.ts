import { readFile } from 'node:fs/promises';
import { expect } from '@playwright/test';
import { OUTBOX } from './environment.ts';

interface Email {
  to: string;
  subject: string;
  code?: string;
  action?: { label: string; url: string };
}

/** Waits for the message to this address that brings `what`, and gives the newest. */
export async function emailWith<K extends 'code' | 'action'>(
  what: K,
  to: string,
): Promise<NonNullable<Email[K]>> {
  let found: Email[K] | undefined;
  await expect
    .poll(
      async () => {
        // A last line without its end is still being written.
        const lines = (await readFile(OUTBOX, 'utf8').catch(() => '')).split('\n').slice(0, -1);
        const emails = lines.map((line) => JSON.parse(line) as Email);
        found = emails.findLast((email) => email.to === to && email[what])?.[what];
        return found;
      },
      { message: `e-mail to ${to} with ${what}` },
    )
    .toBeTruthy();
  return found as NonNullable<Email[K]>;
}
