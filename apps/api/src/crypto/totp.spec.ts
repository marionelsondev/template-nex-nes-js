import {
  base32,
  currentStep,
  matchingStep,
  newRecoveryCode,
  newTotpSecret,
  totpAt,
} from './totp.js';

/** RFC 6238, appendix B. Its codes have 8 digits; ours are the last 6. */
const secret = base32(Buffer.from('12345678901234567890'));

describe('TOTP', () => {
  it('writes the secret in base32 (RFC 4648)', () => {
    expect(secret).toBe('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
    expect(newTotpSecret()).toMatch(/^[A-Z2-7]{32}$/);
  });

  it.each([
    [59, '94287082'],
    [1111111109, '07081804'],
    [1111111111, '14050471'],
    [1234567890, '89005924'],
    [2000000000, '69279037'],
    [20000000000, '65353130'],
  ])('gives the code of the RFC at %d seconds', (seconds, code) => {
    expect(totpAt(secret, currentStep(seconds * 1000))).toBe(code.slice(2));
  });

  it('accepts one step to each side and says which one', () => {
    const now = 1_234_567_890_000;
    const step = currentStep(now);
    const found = [-2, -1, 0, 1, 2].map((offset) =>
      matchingStep(secret, totpAt(secret, step + offset), now),
    );
    expect(found).toEqual([null, step - 1, step, step + 1, null]);
    expect(matchingStep(secret, '', now)).toBeNull();
  });

  it('creates recovery codes without letters that look alike', () => {
    expect(newRecoveryCode()).toMatch(/^([A-HJ-NP-Z2-9]{4}-){2}[A-HJ-NP-Z2-9]{4}$/);
  });
});
