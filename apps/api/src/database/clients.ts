import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
import { tenantExtension } from './tenant-extension.js';

export const createClient = (connectionString: string, max = 10) =>
  new PrismaClient({
    adapter: new PrismaPg({
      connectionString,
      max,
      connectionTimeoutMillis: 5000,
      keepAlive: true,
      // The driver reads dates as UTC, whatever the zone of the server.
      options: '-c TimeZone=UTC',
    }),
  });

const withTenants = (client: PrismaClient) => client.$extends(tenantExtension);
export type TenantPrisma = ReturnType<typeof withTenants>;
export const createTenantClient = (base: PrismaClient): TenantPrisma => withTenants(base);

/** What `withTenant` gives: a transaction already limited to one tenant. */
export type TenantTx = Parameters<Parameters<TenantPrisma['$transaction']>[0]>[0];
/** A transaction that only knows the person: sees their own memberships and tenants. */
export type PersonTx = Parameters<Parameters<PrismaClient['$transaction']>[0]>[0];
export type AuthTx = PersonTx;
