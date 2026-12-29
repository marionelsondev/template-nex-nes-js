import { TenantViolationError } from './context.js';
import { scopeArgs, TENANT_MODELS } from './tenant-extension.js';

const MINE = 'mine';
const OTHER = 'other';

describe('scopeArgs', () => {
  it('knows the tenant models from the schema', () => {
    for (const model of ['Membership', 'Invitation', 'AuditLog', 'Item'])
      expect(TENANT_MODELS).toContain(model);
    for (const model of ['User', 'Session', 'OAuthClient', 'Tenant'])
      expect(TENANT_MODELS).not.toContain(model);
  });

  it.each([
    'findUnique',
    'findUniqueOrThrow',
    'findFirst',
    'findFirstOrThrow',
    'findMany',
    'count',
    'aggregate',
    'groupBy',
    'delete',
    'deleteMany',
    'update',
    'updateMany',
    'updateManyAndReturn',
    'upsert',
  ])('%s only reaches the tenant in use', (operation) => {
    expect(scopeArgs(operation, undefined, MINE)).toMatchObject({ where: { tenantId: MINE } });
    expect(scopeArgs(operation, { where: { id: 1, tenantId: OTHER } }, MINE)).toMatchObject({
      where: { id: 1, tenantId: MINE },
    });
    // Prisma joins the fields of the first level with AND, so an OR does not escape.
    const or = [{ tenantId: OTHER }];
    expect(scopeArgs(operation, { where: { OR: or } }, MINE)).toMatchObject({
      where: { OR: or, tenantId: MINE },
    });
  });

  it('creates only in the tenant in use', () => {
    const row = { title: 'a', tenantId: OTHER, tenant: { connect: { id: OTHER } } };
    const created = { title: 'a', tenantId: MINE };
    expect(scopeArgs('create', { data: row }, MINE)).toEqual({ data: created });
    expect(scopeArgs('createMany', { data: [row, row] }, MINE)).toEqual({
      data: [created, created],
    });
    expect(scopeArgs('createManyAndReturn', { data: row }, MINE)).toEqual({ data: [created] });
    expect(scopeArgs('upsert', { create: row, update: {} }, MINE)).toMatchObject({
      create: created,
    });
  });

  it('never moves a record to another tenant', () => {
    for (const data of [{ tenantId: OTHER }, { tenant: { connect: { id: OTHER } } }]) {
      for (const operation of ['update', 'updateMany', 'updateManyAndReturn'])
        expect(() => scopeArgs(operation, { data }, MINE)).toThrow(TenantViolationError);
      expect(() => scopeArgs('upsert', { update: data }, MINE)).toThrow(TenantViolationError);
    }
  });

  it('refuses an operation it does not know', () => {
    expect(() => scopeArgs('findRaw', {}, MINE)).toThrow(TenantViolationError);
  });
});
