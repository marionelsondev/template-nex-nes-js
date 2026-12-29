import { randomUUID } from 'node:crypto';
import { Inject, Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/config.module.js';
import { isUuid } from '../common/zod.pipe.js';
import type { PrismaClient } from '../generated/prisma/client.js';
import {
  createClient,
  createTenantClient,
  type PersonTx,
  type TenantPrisma,
  type TenantTx,
} from './clients.js';
import {
  currentTransaction,
  requireTenantScope,
  runInTransaction,
  type TenantScope,
  TenantViolationError,
} from './context.js';
import { assertSafeRole, OUT_OF_BUSINESS } from './roles.js';

/**
 * The only door to business data (role `app_runtime`). Every access is a transaction that tells
 * Postgres for which tenant it acts; the setting ends with it, so nothing leaks through the pool.
 */
@Injectable()
export class TenantDatabase implements OnModuleInit, OnModuleDestroy {
  private readonly base: PrismaClient;
  private readonly tenant: TenantPrisma;

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    this.base = createClient(config.DATABASE_URL);
    this.tenant = createTenantClient(this.base);
  }

  onModuleInit(): Promise<void> {
    return assertSafeRole(this.base, 'DATABASE_URL', OUT_OF_BUSINESS);
  }

  async onModuleDestroy(): Promise<void> {
    await this.base.$disconnect();
  }

  async ping(): Promise<void> {
    await this.base.$queryRaw`SELECT 1`;
  }

  /** Runs `fn` for the tenant of the request. A nested call joins the same transaction. */
  withTenant<T>(fn: (tx: TenantTx) => Promise<T>): Promise<T> {
    return this.forTenant(requireTenantScope(), fn);
  }

  /** The same for a tenant that does not come from the request: accepting an invitation, a job. */
  async forTenant<T>(scope: TenantScope, fn: (tx: TenantTx) => Promise<T>): Promise<T> {
    if (!isUuid(scope.tenantId) || (scope.userId !== null && !isUuid(scope.userId)))
      throw new TenantViolationError('Invalid tenant scope');
    const active = currentTransaction();
    if (active) {
      if (active.scope.tenantId !== scope.tenantId || active.scope.userId !== scope.userId)
        throw new TenantViolationError('The tenant cannot change inside a transaction');
      return fn(active.client as TenantTx);
    }
    return this.tenant.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT set_config('app.tenant_id', ${scope.tenantId}, true),
        set_config('app.user_id', ${scope.userId ?? ''}, true)`;
      // A query of Prisma only starts when awaited, so it has to be awaited in here.
      return runInTransaction({ client: tx, scope }, async () => await fn(tx));
    });
  }

  /** Before there is a tenant: the memberships and the tenants of one person, and nothing else. */
  async forPerson<T>(userId: string, fn: (tx: PersonTx) => Promise<T>): Promise<T> {
    if (!isUuid(userId)) throw new TenantViolationError('Invalid person');
    return this.base.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT set_config('app.user_id', ${userId}, true)`;
      return fn(tx);
    });
  }

  /** Gives the id of the new tenant, or null when the person already owns `limit` of them. */
  async createTenant(userId: string, name: string, limit: number): Promise<string | null> {
    return this.forPerson(userId, async (tx) => {
      // One at a time for each person: requests in parallel would all count the same.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${userId}, 0))`;
      if ((await tx.membership.count({ where: { userId, role: 'owner' } })) >= limit) return null;
      const tenantId = randomUUID();
      await tx.$queryRaw`SELECT set_config('app.tenant_id', ${tenantId}, true)`;
      await tx.tenant.create({ data: { id: tenantId, name } });
      await tx.membership.create({ data: { tenantId, userId, role: 'owner' } });
      return tenantId;
    });
  }

  /** The invitation that has this token, whatever its tenant. */
  async findInvitation(tokenHash: string) {
    return this.base.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT set_config('app.invitation_token_hash', ${tokenHash}, true)`;
      return tx.invitation.findUnique({ where: { tokenHash } });
    });
  }
}
