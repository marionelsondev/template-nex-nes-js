export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** A parameter repeated in the address comes as a list. */
export const firstOf = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;
