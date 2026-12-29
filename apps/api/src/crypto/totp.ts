import { createHmac, randomBytes } from 'node:crypto';
import { safeEqual } from './crypto.service.js';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const STEP_SECONDS = 30;

export function base32(bytes: Buffer): string {
  let bits = '';
  for (const byte of bytes) bits += byte.toString(2).padStart(8, '0');
  return (bits.match(/.{1,5}/g) ?? [])
    .map((group) => ALPHABET[parseInt(group.padEnd(5, '0'), 2)])
    .join('');
}

function fromBase32(text: string): Buffer {
  const bits = [...text].map((letter) => ALPHABET.indexOf(letter).toString(2).padStart(5, '0'));
  return Buffer.from((bits.join('').match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2)));
}

export const newTotpSecret = (): string => base32(randomBytes(20));

export const currentStep = (now = Date.now()): number => Math.floor(now / 1000 / STEP_SECONDS);

/** RFC 6238 with SHA-1 and 6 digits: what every authenticator app understands. */
export function totpAt(secret: string, step: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = createHmac('sha1', fromBase32(secret)).update(counter).digest();
  const offset = (mac[19] ?? 0) & 0x0f;
  return String((mac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

/** The step of the code, with one of tolerance to each side, or null. */
export function matchingStep(secret: string, code: string, now = Date.now()): number | null {
  const step = currentStep(now);
  let match: number | null = null;
  for (const candidate of [step - 1, step, step + 1])
    if (safeEqual(totpAt(secret, candidate), code)) match = candidate;
  return match;
}

/** 60 random bits, without the characters that look alike. */
export function newRecoveryCode(): string {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const text = [...randomBytes(12)].map((byte) => letters[byte % 32]).join('');
  return `${text.slice(0, 4)}-${text.slice(4, 8)}-${text.slice(8)}`;
}
