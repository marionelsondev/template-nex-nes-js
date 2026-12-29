import {
  lazy,
  Suspense,
  useState,
  useSyncExternalStore,
  type ComponentType,
  type ReactNode,
} from 'react';

const waiting: (() => Promise<unknown>)[] = [];
let scheduled = false;

function next() {
  const load = waiting.shift();
  if (!load) {
    scheduled = false;
    return;
  }
  void load()
    .catch(() => undefined)
    .then(() => onIdle(next));
}
function onIdle(run: () => void) {
  // Safari has no `requestIdleCallback`.
  if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 4_000 });
  else setTimeout(run, 200);
}
/** After everything the first screen needs. */
function afterLoad(run: () => void) {
  if (document.readyState === 'complete') onIdle(run);
  else window.addEventListener('load', () => onIdle(run), { once: true });
}

const never = () => () => {};

/**
 * A component whose code comes apart. Once `warm` brought it, it is drawn at once: React would
 * keep the fallback of `Lazy` on the screen for 300 ms even with the code already there.
 */
function warmable<P extends object>(Lazy: ComponentType<P>, load: () => Promise<ComponentType<P>>) {
  let ready: ComponentType<P> | null = null;
  function Warmable(props: P) {
    // What takes over the HTML of the server has to be what drew it.
    const hydrating = useSyncExternalStore(
      never,
      () => false,
      () => true,
    );
    const [Chosen] = useState<ComponentType<P>>(() => {
      return hydrating ? Lazy : (ready ?? Lazy);
    });
    return <Chosen {...props} />;
  }
  Warmable.warm = async () => {
    ready ??= await load();
  };
  return Warmable;
}

/**
 * What only shows up after a click: out of the first download of the screen, and fetched as soon
 * as the browser is idle, so the click still opens it at once.
 */
export function lazyOnIdle<P>(load: () => Promise<ComponentType<P>>, loading?: () => ReactNode) {
  const Loaded = lazy(async () => ({ default: (await load()) as ComponentType<object> }));
  const Window = warmable<P & object>(
    (props) => (
      <Suspense fallback={loading?.() ?? null}>
        <Loaded {...props} />
      </Suspense>
    ),
    load as () => Promise<ComponentType<P & object>>,
  );
  if (typeof window !== 'undefined') {
    waiting.push(Window.warm);
    if (!scheduled) {
      scheduled = true;
      afterLoad(next);
    }
  }
  return Window;
}
