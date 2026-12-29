import { Inject, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { visitorOf } from '../common/visitor.js';
import { APP_CONFIG, type AppConfig } from '../config/config.module.js';
import { randomToken, sha256 } from '../crypto/crypto.service.js';
import { AuthDatabase } from '../database/auth-database.js';
import type { AuthTx } from '../database/clients.js';
import type { OAuthClient, OAuthGrant } from '../generated/prisma/client.js';
import { MembershipsService } from '../tenants/memberships.service.js';
import { ClientAuthService, type OAuthParameters, parametersOf } from './client-auth.service.js';
import { DpopService } from './dpop.service.js';
import { GrantsService, isGrantAlive } from './grants.service.js';
import { OAuthError } from './oauth-error.js';
import { checkResource, parseScopes } from './scopes.js';

const ACCESS = 5 * 60 * 1000;
/** Without use. The end of the grant limits it too. */
const REFRESH = 14 * 24 * 60 * 60 * 1000;

const seconds = (date: Date) => Math.floor(date.getTime() / 1000);
const invalidGrant = () =>
  new OAuthError('invalid_grant', 'The code or the refresh token is not valid');

@Injectable()
export class TokenService {
  constructor(
    private readonly db: AuthDatabase,
    private readonly clients: ClientAuthService,
    private readonly dpop: DpopService,
    private readonly grants: GrantsService,
    private readonly memberships: MembershipsService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async token(request: Request) {
    const parameters = parametersOf(request);
    const client = await this.clients.authenticate(request, parameters);
    checkResource(parameters, this.config);
    switch (parameters.grant_type) {
      case 'authorization_code':
        return this.exchangeCode(request, parameters, client);
      case 'refresh_token':
        return this.refresh(request, parameters, client);
      case undefined:
        throw new OAuthError('invalid_request', 'grant_type is required');
      default:
        throw new OAuthError('unsupported_grant_type', 'Use authorization_code or refresh_token');
    }
  }

  private async exchangeCode(request: Request, parameters: OAuthParameters, client: OAuthClient) {
    const { code, code_verifier: verifier, redirect_uri: redirectUri } = parameters;
    if (!code || !verifier || !redirectUri)
      throw new OAuthError('invalid_request', 'code, code_verifier and redirect_uri are required');
    const jkt = await this.dpop.verify(request);
    const codeHash = sha256(code);
    const found = await this.db.client.oAuthCode.findUnique({
      where: { codeHash },
      include: { grant: true },
    });
    if (!found || found.grant.clientId !== client.id) throw invalidGrant();
    const { grant } = found;
    // Used up before anything else is checked: nobody tries verifiers against the same code.
    const { count } = await this.db.client.oAuthCode.updateMany({
      where: { codeHash, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    if (!count) {
      await this.grants.revokeAfterReuse(grant, 'code_reuse', visitorOf(request));
      throw invalidGrant();
    }
    if (
      found.expiresAt <= new Date() ||
      !isGrantAlive(grant) ||
      found.redirectUri !== redirectUri ||
      !/^[\w.~-]{43,128}$/.test(verifier) ||
      sha256(verifier) !== found.codeChallenge ||
      (found.dpopJkt && found.dpopJkt !== jkt)
    )
      throw invalidGrant();
    await this.requireMember(grant);
    return this.issue(this.db.client, grant, jkt, grant.scopes);
  }

  private async refresh(request: Request, parameters: OAuthParameters, client: OAuthClient) {
    if (!parameters.refresh_token)
      throw new OAuthError('invalid_request', 'refresh_token is required');
    const jkt = await this.dpop.verify(request);
    const found = await this.db.client.oAuthToken.findUnique({
      where: { tokenHash: sha256(parameters.refresh_token) },
      include: { grant: true },
    });
    if (found?.kind !== 'refresh' || found.grant.clientId !== client.id) throw invalidGrant();
    const { grant } = found;
    const reused = async () => {
      await this.grants.revokeAfterReuse(grant, 'refresh_reuse', visitorOf(request));
      return invalidGrant();
    };
    if (found.usedAt) throw await reused();
    if (found.dpopJkt !== jkt || found.expiresAt <= new Date() || !isGrantAlive(grant))
      throw invalidGrant();
    const scopes = parameters.scope ? parseScopes(parameters.scope, found.scopes) : found.scopes;
    await this.requireMember(grant);
    // Together: a failure half way does not leave the application with a used token and no other.
    const issued = await this.db.client.$transaction(async (tx) => {
      const { count } = await tx.oAuthToken.updateMany({
        where: { id: found.id, usedAt: null },
        data: { usedAt: new Date() },
      });
      return count ? this.issue(tx, grant, jkt, scopes) : null;
    });
    if (!issued) throw await reused();
    return issued;
  }

  private async requireMember(grant: OAuthGrant): Promise<void> {
    const user = await this.db.client.user.findUnique({ where: { id: grant.userId } });
    if (!user || user.disabledAt || !(await this.memberships.ofGrant(grant))) throw invalidGrant();
  }

  /** `scopes` limits only the access token: the refresh token keeps everything that was granted. */
  private async issue(tx: AuthTx, grant: OAuthGrant, jkt: string, scopes: string[]) {
    const [accessToken, refreshToken] = [randomToken(), randomToken()];
    const expiresAfter = (milliseconds: number) =>
      new Date(Math.min(Date.now() + milliseconds, grant.expiresAt.getTime()));
    const accessExpiresAt = expiresAfter(ACCESS);
    const common = { grantId: grant.id, dpopJkt: jkt };
    await tx.oAuthToken.createMany({
      data: [
        {
          ...common,
          kind: 'access',
          tokenHash: sha256(accessToken),
          scopes,
          expiresAt: accessExpiresAt,
        },
        {
          ...common,
          kind: 'refresh',
          tokenHash: sha256(refreshToken),
          scopes: grant.scopes,
          expiresAt: expiresAfter(REFRESH),
        },
      ],
    });
    return {
      access_token: accessToken,
      token_type: 'DPoP',
      expires_in: Math.round((accessExpiresAt.getTime() - Date.now()) / 1000),
      refresh_token: refreshToken,
      scope: scopes.join(' '),
    };
  }

  /** RFC 7009: the answer is the same for a token that does not exist or is of somebody else. */
  async revoke(request: Request): Promise<void> {
    const { client, token } = await this.tokenOf(request);
    const found = await this.db.client.oAuthToken.findUnique({
      where: { tokenHash: sha256(token) },
      include: { grant: true },
    });
    if (found?.grant.clientId !== client.id) return;
    if (found.kind === 'refresh') await this.grants.revoke(found.grantId, 'application');
    else await this.db.client.oAuthToken.deleteMany({ where: { id: found.id } });
  }

  async introspect(request: Request) {
    const { client, token } = await this.tokenOf(request);
    if (!client.secretHash)
      throw new OAuthError('invalid_client', 'Only a confidential application may introspect');
    const found = await this.grants.findLiveToken(token);
    if (found?.grant.clientId !== client.id || !(await this.memberships.ofGrant(found.grant)))
      return { active: false };
    return {
      active: true,
      ...(found.kind === 'access' && { token_type: 'DPoP' }),
      client_id: client.id,
      sub: found.grant.userId,
      scope: found.scopes.join(' '),
      iss: this.config.WEB_URL,
      aud: this.config.WEB_URL,
      iat: seconds(found.createdAt),
      exp: seconds(found.expiresAt),
      cnf: { jkt: found.dpopJkt },
    };
  }

  private async tokenOf(request: Request): Promise<{ client: OAuthClient; token: string }> {
    const parameters = parametersOf(request);
    const client = await this.clients.authenticate(request, parameters);
    if (!parameters.token) throw new OAuthError('invalid_request', 'token is required');
    return { client, token: parameters.token };
  }
}
