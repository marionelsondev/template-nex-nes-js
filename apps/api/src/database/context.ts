import { AsyncLocalStorage } from 'node:async_hooks';

/** On behalf of which tenant, and of whom, the current code acts. */
export interface TenantScope {
  readonly tenantId: string;
  /** Null in a job without a person. */
  readonly userId: string | null;
  /** The OAuth application acting for the person, when it is one. */
  readonly clientId?: string | null;
}

export interface ActiveTransaction {
  readonly client: unknown;
  readonly scope: TenantScope;
}

interface Store {
  /** Opened empty by the middleware and filled by the guard: both see the same object. */
  readonly slot: { scope?: TenantScope };
  readonly transaction?: ActiveTransaction;
}

/** Something tried to reach tenant data without a tenant, or to change tenant half way. */
export class TenantViolationError extends Error {
  override name = 'TenantViolationError';
}

const storage = new AsyncLocalStorage<Store>();

export const runInRequestScope = <T>(fn: () => T): T => storage.run({ slot: {} }, fn);

/** Called once per request, by the guard, after it checked the membership. */
export function setTenantScope(scope: TenantScope): void {
  const store = storage.getStore();
  if (!store) throw new TenantViolationError('There is no request to give a tenant to');
  if (store.slot.scope) throw new TenantViolationError('This request already has a tenant');
  store.slot.scope = Object.freeze({ ...scope });
}

export function requireTenantScope(): TenantScope {
  const scope = storage.getStore()?.slot.scope;
  if (!scope) throw new TenantViolationError('Tenant data was accessed without a tenant');
  return scope;
}

export const currentTransaction = (): ActiveTransaction | undefined =>
  storage.getStore()?.transaction;

export const runInTransaction = <T>(transaction: ActiveTransaction, fn: () => T): T =>
  storage.run({ slot: storage.getStore()?.slot ?? {}, transaction }, fn);
