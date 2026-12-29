import type { Lookup, RecordRef } from '@/components/fields';
import { matches } from '@/lib/matches';
import { groups } from '@/mock/groups';
import { people } from '@/mock/people';

/** The records that fields of other records point to. */
export const ownerRefs: RecordRef[] = people.map(({ id, name, email }) => ({
  id,
  name,
  detail: email,
}));
export const groupRefs: RecordRef[] = groups.map(({ id, name, segment }) => ({
  id,
  name,
  detail: segment,
  href: `/groups?open=${id}`,
}));

export const refOf = (refs: readonly RecordRef[], id: string): RecordRef | null =>
  refs.find((ref) => ref.id === id) ?? null;

export const lookupIn =
  (refs: readonly RecordRef[]): Lookup =>
  (text, limit) => {
    const items = refs.filter(({ name }) => matches(name, text));
    return Promise.resolve({ items: items.slice(0, limit), total: items.length });
  };
