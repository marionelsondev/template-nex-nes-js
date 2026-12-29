import { Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { isUuid } from '../common/zod.pipe.js';
import { safeEqual, sha256 } from '../crypto/crypto.service.js';
import { AuthDatabase } from '../database/auth-database.js';
import type { OAuthClient } from '../generated/prisma/client.js';
import { OAuthError } from './oauth-error.js';

export type OAuthParameters = Readonly<Record<string, string>>;

/** The form of the protocol: no parameter twice, which two readers could understand differently. */
export function parametersOf(request: Request): OAuthParameters {
  if (!request.is('application/x-www-form-urlencoded'))
    throw new OAuthError('invalid_request', 'Use application/x-www-form-urlencoded');
  const parameters: Record<string, string> = {};
  for (const [name, value] of Object.entries((request.body ?? {}) as Record<string, unknown>)) {
    if (typeof value !== 'string') throw new OAuthError('invalid_request', `Repeated ${name}`);
    // RFC 6749, 3.1: empty is the same as absent.
    if (value) parameters[name] = value;
  }
  return parameters;
}

@Injectable()
export class ClientAuthService {
  constructor(private readonly db: AuthDatabase) {}

  async authenticate(request: Request, parameters: OAuthParameters): Promise<OAuthClient> {
    const refuse = () => new OAuthError('invalid_client', 'Client authentication failed');
    const basic = this.basic(request);
    const clientId = basic?.id ?? parameters.client_id;
    if (!isUuid(clientId) || (parameters.client_id && parameters.client_id !== clientId))
      throw refuse();
    if (parameters.client_secret || parameters.client_assertion)
      throw new OAuthError('invalid_client', 'Send the secret with HTTP Basic');
    const client = await this.db.client.oAuthClient.findUnique({ where: { id: clientId } });
    if (!client || client.disabledAt) throw refuse();
    if (client.secretHash) {
      if (!basic || !safeEqual(sha256(basic.secret), client.secretHash)) throw refuse();
    } else if (basic) throw refuse();
    return client;
  }

  private basic(request: Request): { id: string; secret: string } | null {
    const header = request.get('authorization');
    if (!header) return null;
    const [scheme, value = ''] = header.split(' ');
    const [id, secret, extra] = Buffer.from(value, 'base64').toString().split(':');
    if (scheme?.toLowerCase() !== 'basic' || !id || !secret || extra !== undefined)
      throw new OAuthError('invalid_client', 'Only HTTP Basic is accepted');
    try {
      return { id: decodeURIComponent(id), secret: decodeURIComponent(secret) };
    } catch {
      throw new OAuthError('invalid_client', 'Malformed credentials');
    }
  }
}
