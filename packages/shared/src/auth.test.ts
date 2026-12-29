import { describe, expect, it } from 'vitest';
import { resetPasswordBodySchema, signInBodySchema, signUpBodySchema } from './auth.js';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from './vocabulary.js';

const valid = { name: 'Ana Souza', email: 'ana@example.com', password: 'uma frase bem longa' };
const accepts = (change: Partial<typeof valid>) =>
  signUpBodySchema.safeParse({ ...valid, ...change }).success;

describe('new password', () => {
  it('has a minimum and a maximum length, and no other rule', () => {
    expect(accepts({ password: 'a'.repeat(PASSWORD_MIN_LENGTH - 1) })).toBe(false);
    expect(accepts({ password: 'a'.repeat(PASSWORD_MIN_LENGTH) })).toBe(true);
    expect(accepts({ password: 'a'.repeat(PASSWORD_MAX_LENGTH) })).toBe(true);
    expect(accepts({ password: 'a'.repeat(PASSWORD_MAX_LENGTH + 1) })).toBe(false);
  });

  it('is the same when typed on keyboards that compose the accents differently', () => {
    const composed = 'coração de leão';
    const decomposed = composed.normalize('NFD');
    expect(decomposed).not.toBe(composed);
    const code = '123456';
    expect(resetPasswordBodySchema.parse({ code, password: decomposed }).password).toBe(composed);
    expect(signInBodySchema.parse({ email: valid.email, password: decomposed }).password).toBe(
      composed,
    );
  });

  it('is measured after the normalization, which makes some characters longer', () => {
    // One ligature that NFKC writes with three letters.
    expect(accepts({ password: 'ﬃ'.repeat(Math.ceil(PASSWORD_MIN_LENGTH / 3)) })).toBe(true);
    expect(accepts({ password: 'ﬃ'.repeat(PASSWORD_MAX_LENGTH / 2) })).toBe(false);
  });

  it('keeps the spaces at the ends', () => {
    const password = '  espaços nas pontas  ';
    expect(signUpBodySchema.parse({ ...valid, password }).password).toBe(password);
  });
});

describe('password at the sign-in', () => {
  it('accepts a short one, from an older rule, but never a huge one', () => {
    const signIn = (password: string) =>
      signInBodySchema.safeParse({ email: valid.email, password }).success;
    expect(signIn('curta')).toBe(true);
    expect(signIn('')).toBe(false);
    expect(signIn('a'.repeat(PASSWORD_MAX_LENGTH + 1))).toBe(false);
  });
});

describe('name of the person', () => {
  it.each(['Ana Souza', "Joana d'Arc", 'José da Silva Jr.', '李小龙'])('accepts %s', (name) => {
    expect(accepts({ name })).toBe(true);
  });

  it.each([
    ['a link', 'Ganhe em https://example.com'],
    ['a tag', '<b>Ana</b>'],
    ['a line break', 'Ana\r\nBcc: todos@example.com'],
    ['another control character', 'Ana\u0000'],
    ['only spaces', '   '],
    ['too many characters', 'a'.repeat(121)],
  ])('refuses %s, because it goes inside e-mails', (_what, name) => {
    expect(accepts({ name })).toBe(false);
  });
});

describe('e-mail', () => {
  it('is kept in lower case and without spaces around, so one inbox has one account', () => {
    expect(signUpBodySchema.parse({ ...valid, email: '  Ana@Example.COM ' }).email).toBe(
      'ana@example.com',
    );
  });

  it.each(['ana', 'ana@', 'ana@example.com, bia@example.com', 'Ana <ana@example.com>'])(
    'refuses %s',
    (email) => {
      expect(accepts({ email })).toBe(false);
    },
  );
});

it('refuses a field that is not in the contract', () => {
  expect(signUpBodySchema.safeParse({ ...valid, role: 'owner' }).success).toBe(false);
});
