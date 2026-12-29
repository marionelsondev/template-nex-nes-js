import { vi } from 'vitest';

/** Simulated 'next/navigation' router in component tests (see 'vitest.setup.ts'). */
export const routerMock = {
  push: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
  back: vi.fn(),
  forward: vi.fn(),
  prefetch: vi.fn(),
};

export const navigationState = { pathname: '/' };

export function resetRouterMock(): void {
  for (const fn of Object.values(routerMock)) fn.mockReset();
  navigationState.pathname = '/';
}
