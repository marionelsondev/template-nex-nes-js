import type { FieldExit, RecordRef } from '../types';
import { useRecordSearch } from '../use-record-search';
import type { EditorProps } from './types';

/** What a link offers for what is being searched, and the records already chosen. */
export function useLookup({ field, draft, onDraft, onPick, typed }: EditorProps) {
  const many = field.type === 'records';
  const {
    data,
    first,
    typed: text,
    ...found
  } = useRecordSearch(field.lookup, {
    limit: field.preview ? (many ? 8 : 5) : 20,
    start: typed,
  });
  const chosen = (Array.isArray(draft) ? draft : draft ? [draft] : []) as RecordRef[];
  const has = (id: string) => chosen.some((item) => item.id === id);
  const all = data?.items ?? [];
  const free = many ? all.filter(({ id }) => !has(id)) : all;
  const isNew = chosen.some(({ id, name }) => !id && name === text);

  /** Of several, it stays open for the next one, unless the person leaves. */
  function choose(one: RecordRef, exit: FieldExit = 'stay') {
    if (!many) return onPick(one, exit);
    const next = [...chosen, one];
    if (exit !== 'stay') return onPick(next, exit);
    onDraft(next);
    found.setSearch('');
  }
  return {
    ...found,
    many,
    items: free,
    /** The ones that answer the search and are already chosen: another choice takes them out. */
    marked: many && text ? all.filter(({ id }) => has(id)) : [],
    total: (data?.total ?? all.length) - (all.length - free.length),
    create: data?.canCreate && text && !isNew ? text : null,
    /** In the order of the choice. One that will be created has no id yet. */
    chosen,
    choose,
    /** Chosen before the answer: it is waited for. */
    async chooseFirst(exit: FieldExit) {
      const one = await first(many ? chosen.map(({ id }) => id) : []);
      if (one) choose(one, exit);
    },
    remove: ({ id, name }: RecordRef) =>
      many
        ? onDraft(chosen.filter((item) => (id ? item.id !== id : item.id || item.name !== name)))
        : onPick(null),
    removeLast: () => many && chosen.length > 0 && onDraft(chosen.slice(0, -1)),
  };
}
