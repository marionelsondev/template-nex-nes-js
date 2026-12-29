import { Injectable } from '@nestjs/common';
import type { OAuthScope } from '@app/shared';
import type { Request } from 'express';
import { ApiError } from '../common/api-error.js';
import type { AppConfig } from '../config/config.module.js';
import { AuthDatabase } from '../database/auth-database.js';
import type { OAuthGrant } from '../generated/prisma/client.js';
import { DPOP_ALGORITHMS, DpopService } from './dpop.service.js';
import { GrantsService } from './grants.service.js';
import { OAuthError } from './oauth-error.js';

const TOUCH_EVERY = 5 * 60 * 1000;

/** The challenge of a 401 (RFC 9449, 7.1; RFC 9728, 5.1): why, and where to learn how to enter. */
export function wwwAuthenticate(error: unknown, config: AppConfig): string {
  const fields = {
    // Without credentials there is no error to explain (RFC 6750, 3.1).
    ...(error instanceof OAuthError && {
      error: error.code,
      error_description: error.description,
    }),
    algs: DPOP_ALGORITHMS.join(' '),
    resource_metadata: `${config.WEB_URL}/.well-known/oauth-protected-resource`,
  };
  return `DPoP ${Object.entries(fields)
    .map(([name, value]) => `${name}="${value}"`)
    .join(', ')}`;
}

/** Who calls the API with an access token. The guard still reads the membership and the role. */
@Injectable()
export class OAuthAccessService {
  constructor(
    private readonly db: AuthDatabase,
    private readonly dpop: DpopService,
    private readonly grants: GrantsService,
  ) {}

  async authenticate(request: Request): Promise<{
    grant: OAuthGrant;
    app: { clientId: string; grantId: string; scopes: OAuthScope[] };
  }> {
    const token = /^DPoP ([\w-]{43})$/i.exec(request.get('authorization') ?? '')?.[1];
    if (!token) throw new ApiError('unauthenticated');
    const found = await this.grants.findLiveToken(token);
    const invalid = () => new OAuthError('invalid_token', 'The access token is not valid');
    if (found?.kind !== 'access') throw invalid();
    if ((await this.dpop.verify(request, token)) !== found.dpopJkt) throw invalid();
    const { grant } = found;
    const stale = new Date(Date.now() - TOUCH_EVERY);
    if (!grant.lastUsedAt || grant.lastUsedAt < stale)
      await this.db.client.oAuthGrant.updateMany({
        where: { id: grant.id },
        data: { lastUsedAt: new Date() },
      });
    return {
      grant,
      app: { clientId: grant.clientId, grantId: grant.id, scopes: found.scopes as OAuthScope[] },
    };
  }
}
