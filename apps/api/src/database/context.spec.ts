import { setImmediate } from 'node:timers/promises';
import {
  currentTransaction,
  requireTenantScope,
  runInRequestScope,
  runInTransaction,
  setTenantScope,
  TenantViolationError,
} from './context.js';

const scope = (tenantId: string) => ({ tenantId, userId: null });

describe('tenant context', () => {
  it('has no tenant until the request receives one', () => {
    expect(() => requireTenantScope()).toThrow(TenantViolationError);
    expect(() => setTenantScope(scope('a'))).toThrow(TenantViolationError);
    runInRequestScope(() => expect(() => requireTenantScope()).toThrow(TenantViolationError));
  });

  it('gives a tenant once, and nobody changes it after', () => {
    runInRequestScope(() => {
      const given = scope('a');
      setTenantScope(given);
      given.tenantId = 'b';
      expect(requireTenantScope().tenantId).toBe('a');
      expect(() => Object.assign(requireTenantScope(), { tenantId: 'b' })).toThrow(TypeError);
      expect(() => setTenantScope(scope('b'))).toThrow(TenantViolationError);
    });
  });

  it('does not mix requests that run at the same time', async () => {
    const request = (tenantId: string) =>
      runInRequestScope(async () => {
        await setImmediate();
        setTenantScope(scope(tenantId));
        await setImmediate();
        return requireTenantScope().tenantId;
      });
    expect(await Promise.all(['a', 'b', 'c'].map(request))).toEqual(['a', 'b', 'c']);
  });

  it('shows the transaction only inside it, with the tenant of the request', () => {
    runInRequestScope(() => {
      setTenantScope(scope('a'));
      const transaction = { client: {}, scope: scope('a') };
      runInTransaction(transaction, () => {
        expect(currentTransaction()).toBe(transaction);
        expect(requireTenantScope().tenantId).toBe('a');
      });
      expect(currentTransaction()).toBeUndefined();
    });
  });
});
