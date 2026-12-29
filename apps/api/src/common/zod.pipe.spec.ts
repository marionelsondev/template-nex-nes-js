import { signInBodySchema, signUpBodySchema } from '@app/shared';
import { z } from 'zod';
import { ApiError } from './api-error.js';
import { IdPipe, ZodPipe } from './zod.pipe.js';

function answer(run: () => unknown): unknown {
  try {
    run();
  } catch (error) {
    if (error instanceof ApiError) return error.getResponse();
    throw error;
  }
  return 'accepted';
}

describe('ZodPipe', () => {
  const pipe = new ZodPipe(signInBodySchema);

  it('gives back the value as the contract transforms it', () => {
    const body = { email: ' Ana@Example.com ', password: 'x' };
    expect(pipe.transform(body, { type: 'body' })).toEqual({
      email: 'ana@example.com',
      password: 'x',
    });
  });

  it('says what each field needs, also without a body', () => {
    const missing = { email: 'Informe o e-mail.', password: 'Informe a senha.' };
    for (const body of [undefined, null, {}])
      expect(answer(() => pipe.transform(body, { type: 'body' }))).toMatchObject({
        statusCode: 400,
        code: 'validation_failed',
        message: missing.email,
        fieldMessages: missing,
      });
  });

  it('refuses a field that is not in the contract', () => {
    const body = { name: 'Ana', email: 'a@b.co', password: 'uma senha comprida', admin: true };
    expect(answer(() => new ZodPipe(signUpBodySchema).transform(body, { type: 'body' }))).toEqual(
      expect.objectContaining({ code: 'validation_failed' }),
    );
  });

  it('does not turn a missing query into an object', () => {
    const query = new ZodPipe(z.string().default('sign_in'));
    expect(query.transform(undefined, { type: 'query' })).toBe('sign_in');
  });
});

describe('IdPipe', () => {
  it('answers not found to what is not an id', () => {
    const id = '0190a5b0-7c1e-7000-8000-000000000001';
    expect(new IdPipe().transform(id)).toBe(id);
    for (const value of ['1', `${id}\n`, `${id}'--`])
      expect(answer(() => new IdPipe().transform(value))).toMatchObject({ statusCode: 404 });
  });
});
