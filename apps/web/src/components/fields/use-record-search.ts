import { useEffect, useRef, useState } from 'react';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import type { Lookup, LookupAnswer, RecordRef } from './types';

const nothing: Lookup = () => Promise.resolve({ items: [] });

/** Records searched for by name, while the person types. The last answer stays until the next. */
export function useRecordSearch(
  lookup: Lookup = nothing,
  { limit, start = '', skipEmpty = false }: { limit: number; start?: string; skipEmpty?: boolean },
) {
  const [search, setSearch] = useState(start);
  const typed = search.trim();
  const asked = useDebouncedValue(typed, 150);
  const [answer, setAnswer] = useState<{
    of: string;
    data: LookupAnswer | null;
    error: Error | null;
  } | null>(null);
  // Whoever describes the field may give a new function at each drawing: only the text asks again.
  const [ask] = useState(() => lookup);
  useEffect(() => {
    if (skipEmpty && !asked) return;
    let current = true;
    ask(asked, limit).then(
      (data) => current && setAnswer({ of: asked, data, error: null }),
      (error: unknown) =>
        current &&
        setAnswer({
          of: asked,
          data: null,
          error: error instanceof Error ? error : new Error('Não foi possível buscar.'),
        }),
    );
    return () => {
      current = false;
    };
  }, [ask, asked, limit, skipEmpty]);
  const latest = useRef(typed);
  return {
    search,
    typed,
    data: answer?.data ?? null,
    error: answer?.of === typed ? answer.error : null,
    /** The list on the screen is the one of what is typed. */
    settled: answer?.of === typed && answer.data !== null,
    setSearch: (text: string) => {
      latest.current = text.trim();
      setSearch(text);
    },
    /**
     * For who chose before the answer: the first one of what is typed, or its name to be created.
     * Null: nothing left to choose, or the person went on typing.
     */
    first: async (except: readonly string[] = []): Promise<RecordRef | null> => {
      const answer = await ask(typed, limit).catch(() => null);
      if (!answer || latest.current !== typed) return null;
      const found = answer.items.find(({ id }) => !except.includes(id));
      if (found) return found;
      return answer.canCreate && typed && !answer.items.length ? { id: '', name: typed } : null;
    },
  };
}
