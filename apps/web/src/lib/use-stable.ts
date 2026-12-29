import { useLayoutEffect, useState } from 'react';

type Functions = Record<string, (...args: never[]) => unknown>;

function forwarding<T extends Functions>(latest: T) {
  let current = latest;
  return {
    functions: Object.fromEntries(
      Object.keys(latest).map((name) => [name, (...args: never[]) => current[name]!(...args)]),
    ) as T,
    update: (next: T) => {
      current = next;
    },
  };
}

/**
 * Functions that stay the same between renders and always run the latest version, so that whoever
 * receives one may be `memo`.
 */
export function useStable<T extends Functions>(latest: T): T {
  const [{ functions, update }] = useState(() => forwarding(latest));
  useLayoutEffect(() => update(latest));
  return functions;
}
