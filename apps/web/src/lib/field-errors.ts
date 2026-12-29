import { isApiRequestError } from './api-client';

/** What the API said about a field. Which fields are needed and how to fill them, only it knows. */
export function fieldError(error: unknown, field: string): string | null {
  return isApiRequestError(error) ? (error.fieldMessages?.[field] ?? null) : null;
}

/** The same, counting what is inside the field, as `phones.0.value` in `phones`. */
export function fieldErrorWithin(error: unknown, field: string): string | null {
  const own = fieldError(error, field);
  if (own || !isApiRequestError(error)) return own;
  const inside = Object.entries(error.fieldMessages ?? {}).find(([path]) =>
    path.startsWith(field + '.'),
  );
  return inside?.[1] ?? null;
}
