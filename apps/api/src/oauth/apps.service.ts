import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { AppView, CreateAppBody, CreatedApp, OAuthScope } from '@app/shared';
import { ApiError } from '../common/api-error.js';
import { randomToken, sha256 } from '../crypto/crypto.service.js';
import { AuthDatabase } from '../database/auth-database.js';
import { requireTenantScope } from '../database/context.js';
import { TenantDatabase } from '../database/tenant-database.js';
import type { OAuthClient } from '../generated/prisma/client.js';
import { audit } from '../tenants/audit.js';
import { lockAndAllow } from '../tenants/turn.js';
import { redirectUriProblem } from './redirect-uri.js';

const viewOf = (client: OAuthClient): AppView => ({
  id: client.id,
  name: client.name,
  kind: client.secretHash ? 'confidential' : 'public',
  redirectUris: client.redirectUris,
  scopes: client.scopes as OAuthScope[],
  createdAt: client.createdAt.toISOString(),
});

/**
 * The applications of a tenant. They live with the credentials (`app_auth`), where there is no row
 * level security: every query here carries the owner.
 */
@Injectable()
export class AppsService {
  constructor(
    private readonly db: AuthDatabase,
    private readonly tenants: TenantDatabase,
  ) {}

  async list(): Promise<AppView[]> {
    const clients = await this.db.client.oAuthClient.findMany({
      where: { ownerId: requireTenantScope().tenantId },
      orderBy: { createdAt: 'desc' },
    });
    return clients.map(viewOf);
  }

  async create(body: CreateAppBody): Promise<CreatedApp> {
    const fieldMessages: Record<string, string> = {};
    for (const [index, uri] of body.redirectUris.entries()) {
      const problem = redirectUriProblem(uri);
      if (problem) fieldMessages[`redirectUris.${index}`] = problem;
    }
    const [message] = Object.values(fieldMessages);
    if (message) throw new ApiError('validation_failed', { message, fieldMessages });

    const id = randomUUID();
    const clientSecret = body.kind === 'confidential' ? randomToken() : null;
    // The two tables belong to two database roles, so there is no common transaction. The history is
    // written first: it may tell of an application that failed, never miss one that exists.
    await this.tenants.withTenant(async (tx) => {
      await lockAndAllow(tx, 'create', 'apps');
      await audit(tx, 'app.created', id, { name: body.name });
    });
    const client = await this.db.client.oAuthClient.create({
      data: {
        id,
        ownerId: requireTenantScope().tenantId,
        name: body.name,
        authMethod: clientSecret ? 'client_secret_basic' : 'none',
        secretHash: clientSecret && sha256(clientSecret),
        redirectUris: [...new Set(body.redirectUris)],
        scopes: [...new Set(body.scopes)],
      },
    });
    return { ...viewOf(client), clientSecret };
  }

  /** Its requests, grants, codes and tokens go with it, at once. */
  async remove(id: string): Promise<void> {
    const where = { id, ownerId: requireTenantScope().tenantId };
    const client = await this.db.client.oAuthClient.findFirst({ where });
    if (!client) throw new ApiError('not_found');
    await this.tenants.withTenant(async (tx) => {
      await lockAndAllow(tx, 'delete', 'apps');
      await audit(tx, 'app.deleted', id, { name: client.name });
      // Last: if it fails, the history does not keep a deletion that did not happen.
      await this.db.client.oAuthClient.deleteMany({ where });
    });
  }
}
