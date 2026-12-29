import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import { resetRouterMock } from './src/test/router';

// The router of Next does not exist in component tests: this one lets them check where it goes.
vi.mock('next/navigation', async () => {
  const { routerMock, navigationState } = await import('./src/test/router');
  return {
    useRouter: () => routerMock,
    usePathname: () => navigationState.pathname,
    useSearchParams: () => new URLSearchParams(),
  };
});

// jsdom does not have ResizeObserver, which Radix menus and dialogues use.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
// Direct assignment (not `vi.stubGlobal`): the `unstubGlobals` of the configuration would undo the
// stub.
globalThis.ResizeObserver = ResizeObserverStub;

// jsdom also has neither pointer capture nor 'scrollIntoView', which the selector (Radix Select)
// and the search list (cmdk) call when opening and highlighting an item.
const missingInJsdom: Record<string, () => unknown> = {
  hasPointerCapture: () => false,
  setPointerCapture: () => undefined,
  releasePointerCapture: () => undefined,
  scrollIntoView: () => undefined,
};
for (const [name, fallback] of Object.entries(missingInJsdom)) {
  if (!(name in Element.prototype))
    Object.defineProperty(Element.prototype, name, { value: fallback });
}

// The commands of a formatted text (bold, link): jsdom writes nothing by itself.
document.execCommand ??= () => true;
document.queryCommandState ??= () => false;

// The first render of each file is slow (loads Radix components); 1s is little on loaded machine.
configure({ asyncUtilTimeout: 5000 });

beforeEach(() => {
  resetRouterMock();
});

// Without `globals`, the Testing Library does not clean the DOM alone between tests.
afterEach(() => {
  cleanup();
});
