import { Inject, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { calculateJwkThumbprint, decodeProtectedHeader, EmbeddedJWK, jwtVerify } from 'jose';
import { APP_CONFIG, type AppConfig } from '../config/config.module.js';
import { sha256 } from '../crypto/crypto.service.js';
import { AuthDatabase } from '../database/auth-database.js';
import { Prisma } from '../generated/prisma/client.js';
import { OAuthError } from './oauth-error.js';

/** Only asymmetric: with HMAC the proof would prove nothing. */
export const DPOP_ALGORITHMS = ['ES256', 'ES384', 'EdDSA', 'PS256'];
const MAX_AGE_SECONDS = 60;
const FUTURE_SECONDS = 10;

/**
 * DPoP (RFC 9449): each request brings a signature made with the private key of the application over
 * the method, the address and the token. A token that leaks is useless without that key.
 */
@Injectable()
export class DpopService {
  constructor(
    private readonly db: AuthDatabase,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  /** Checks the proof of this request and returns the thumbprint of its key. */
  async verify(request: Request, accessToken?: string): Promise<string> {
    const refuse = (why: string) => new OAuthError('invalid_dpop_proof', why);
    // Node joins repeated headers with a comma, which no JWT has.
    const proof = request.get('dpop');
    if (!proof || proof.length > 4096 || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(proof))
      throw refuse('One DPoP proof is required');
    let jkt: string;
    let claims;
    try {
      const { jwk } = decodeProtectedHeader(proof);
      if (!jwk || 'd' in jwk || 'k' in jwk) throw refuse('The key must be a public key');
      ({ payload: claims } = await jwtVerify(proof, EmbeddedJWK, {
        typ: 'dpop+jwt',
        algorithms: DPOP_ALGORITHMS,
        requiredClaims: ['jti', 'iat', 'htm', 'htu'],
      }));
      jkt = await calculateJwkThumbprint(jwk);
    } catch (error) {
      throw error instanceof OAuthError ? error : refuse('Invalid signature or format');
    }
    const age = Date.now() / 1000 - (claims.iat ?? 0);
    if (age > MAX_AGE_SECONDS || age < -FUTURE_SECONDS) throw refuse('The proof is not recent');
    if (claims.htm !== request.method) throw refuse('htm does not match the method');
    if (!this.sameAddress(claims.htu, request)) throw refuse('htu does not match the address');
    if (accessToken !== undefined && claims.ath !== sha256(accessToken))
      throw refuse('ath does not match the token');
    if (typeof claims.jti !== 'string' || !claims.jti || claims.jti.length > 256)
      throw refuse('Invalid jti');
    await this.refuseReplay(`${jkt}:${claims.jti}`);
    return jkt;
  }

  private sameAddress(htu: unknown, request: Request): boolean {
    if (typeof htu !== 'string' || !URL.canParse(htu)) return false;
    const given = new URL(htu);
    const expected = new URL(request.originalUrl, this.config.WEB_URL);
    return given.origin === this.config.WEB_URL && given.pathname === expected.pathname;
  }

  /** The database refuses the second insert, even when both arrive together or at two servers. */
  private async refuseReplay(proof: string): Promise<void> {
    const expiresAt = new Date(Date.now() + 2 * (MAX_AGE_SECONDS + FUTURE_SECONDS) * 1000);
    try {
      await this.db.client.oAuthReplay.create({ data: { hash: sha256(proof), expiresAt } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
        throw new OAuthError('invalid_dpop_proof', 'This proof was already used');
      throw error;
    }
  }
}
