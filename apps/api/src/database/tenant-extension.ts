import { Prisma } from '../generated/prisma/client.js';
import { currentTransaction, TenantViolationError } from './context.js';

const TENANT_FIELD = 'tenantId';

/** Read from the schema, never from a list written by hand: a new model with `tenantId` enters alone. */
export const TENANT_MODELS: ReadonlySet<string> = new Set(
  Object.values(Prisma.ModelName).filter((model) => {
    const fields = (Prisma as unknown as Record<string, Record<string, string> | undefined>)[
      `${model}ScalarFieldEnum`
    ];
    return fields && TENANT_FIELD in fields;
  }),
);

type Args = Record<string, unknown>;
const asArgs = (value: unknown): Args =>
  typeof value === 'object' && value !== null ? (value as Args) : {};

const inTenant = (where: unknown, tenantId: string): Args => ({ ...asArgs(where), tenantId });

function newRow(data: unknown, tenantId: string): Args {
  const { tenant: _relation, ...rest } = asArgs(data);
  return { ...rest, tenantId };
}

function sameTenant(data: unknown): Args {
  const args = asArgs(data);
  if ('tenant' in args || TENANT_FIELD in args)
    throw new TenantViolationError('A record never changes tenant');
  return args;
}

/** What each operation of Prisma receives. An operation not listed here is refused. */
export function scopeArgs(operation: string, input: unknown, tenantId: string): Args {
  const args = asArgs(input);
  switch (operation) {
    case 'findUnique':
    case 'findUniqueOrThrow':
    case 'findFirst':
    case 'findFirstOrThrow':
    case 'findMany':
    case 'count':
    case 'aggregate':
    case 'groupBy':
    case 'delete':
    case 'deleteMany':
      return { ...args, where: inTenant(args.where, tenantId) };
    case 'update':
    case 'updateMany':
    case 'updateManyAndReturn':
      return { ...args, data: sameTenant(args.data), where: inTenant(args.where, tenantId) };
    case 'create':
      return { ...args, data: newRow(args.data, tenantId) };
    case 'createMany':
    case 'createManyAndReturn': {
      const rows = Array.isArray(args.data) ? args.data : [args.data];
      return { ...args, data: rows.map((row) => newRow(row, tenantId)) };
    }
    case 'upsert':
      return {
        ...args,
        where: inTenant(args.where, tenantId),
        update: sameTenant(args.update),
        create: newRow(args.create, tenantId),
      };
    default:
      throw new TenantViolationError(`${operation} is not supported on tenant data`);
  }
}

/**
 * First layer of the isolation: every operation on a tenant model carries the tenant of the
 * transaction. What goes through a relation (`include`, nested writes) or raw SQL does not pass here;
 * the row level security of Postgres, the second layer, covers it.
 */
export const tenantExtension = Prisma.defineExtension({
  name: 'tenant-isolation',
  query: {
    $allModels: {
      async $allOperations({ model, operation, args, query }) {
        if (!TENANT_MODELS.has(model)) return await query(args);
        const active = currentTransaction();
        if (!active) throw new TenantViolationError(`${model} was accessed outside withTenant`);
        return await query(scopeArgs(operation, args, active.scope.tenantId));
      },
    },
  },
});
