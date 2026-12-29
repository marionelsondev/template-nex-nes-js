import { fieldErrorWithin } from '@/lib/field-errors';

/** Why something was refused: what was said about the field, or the message of the error. */
export const problemOf = (error: unknown, field: string, otherwise: string): string =>
  fieldErrorWithin(error, field) ??
  (error instanceof Error && error.message ? error.message : otherwise);
