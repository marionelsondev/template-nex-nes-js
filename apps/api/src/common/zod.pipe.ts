import { type ArgumentMetadata, Injectable, type PipeTransform } from '@nestjs/common';
import { z } from 'zod';
import { ApiError } from './api-error.js';

z.config(z.locales.pt());

/** Validates a body with a contract of `@app/shared`; a failure answers what each field needs. */
export class ZodPipe<T extends z.ZodType> implements PipeTransform<unknown, z.output<T>> {
  constructor(private readonly schema: T) {}

  transform(value: unknown, { type }: Pick<ArgumentMetadata, 'type'>): z.output<T> {
    // A request without a body is an empty one: each field says what is missing.
    const result = this.schema.safeParse(type === 'body' ? (value ?? {}) : value);
    if (result.success) return result.data;
    const fieldMessages: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const field = issue.path.join('.');
      if (field) fieldMessages[field] ??= issue.message;
    }
    const [first] = Object.values(fieldMessages);
    throw new ApiError('validation_failed', { fieldMessages, ...(first && { message: first }) });
  }
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const isUuid = (value: unknown): value is string =>
  typeof value === 'string' && UUID.test(value);

/** An id of the route. What is not one cannot exist: 404, the same as an unknown id. */
@Injectable()
export class IdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!isUuid(value)) throw new ApiError('not_found');
    return value;
  }
}
