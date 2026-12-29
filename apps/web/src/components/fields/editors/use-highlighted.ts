import { useState } from 'react';

/**
 * The option Enter chooses: the first one again each time the options change, and then the one the
 * person walked to.
 */
export function useHighlighted(options: readonly string[], first = options[0] ?? '') {
  const answer = options.join();
  const [walked, walk] = useState({ answer, id: '' });
  const there = walked.answer === answer && options.includes(walked.id);
  return {
    active: there ? walked.id : first,
    /** The person walked to another one. */
    moved: there && walked.id !== first,
    walk: (id: string) => walk({ answer, id }),
  };
}
