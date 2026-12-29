import { Inject, Injectable } from '@nestjs/common';
import type { ConsentBody, ConsentResult, ConsentView, OAuthScope } from '@app/shared';
import type { Request } from 'express';
import { type CurrentSession, hasSecondFactor } from '../access/principal.js';
import { SecurityEvents } from '../auth/security-events.service.js';
import { isRecent, SessionsService } from '../auth/sessions.service.js';
import { ApiError } from '../common/api-error.js';
import type { Visitor } from '../common/visitor.js';
import { isUuid } from '../common/zod.pipe.js';
import { APP_CONFIG, type AppConfig } from '../config/config.module.js';
import { randomToken, sha256 } from '../crypto/crypto.service.js';
import { AuthDatabase } from '../database/auth-database.js';
import type { OAuthRequest } from '../generated/prisma/client.js';
import { MembershipsService } from '../tenants/memberships.service.js';
import { ClientAuthService, parametersOf } from './client-auth.service.js';
import { DpopService } from './dpop.service.js';
import { OAuthError } from './oauth-error.js';
import { matchesRedirectUri } from './redirect-uri.js';
import { checkResource, parseScopes, SCOPE_LABELS } from './scopes.js';

const REQUEST_URI = 'urn:ietf:params:oauth:request_uri:';
const PUSHED_SECONDS = 90;
/** Enough for the person to sign in, or even to create the account, before deciding. */
const CONSENT = 10 * 60 * 1000;
const CODE = 60 * 1000;
const GRANT = 90 * 24 * 60 * 60 * 1000;
/** Visible ASCII and spaces (RFC 6749, A.5): Postgres does not keep every other character. */
const STATE = /^[\x20-\x7e]{1,512}$/;

const after = (milliseconds: number) => new Date(Date.now() + milliseconds);

/** From what the application pushes (RFC 9126) until the code goes back to it. */
@Injectable()
export class AuthorizationService {
  constructor(
    private readonly db: AuthDatabase,
    private readonly clients: ClientAuthService,
    private readonly dpop: DpopService,
    private readonly memberships: MembershipsService,
    private readonly sessions: SessionsService,
    private readonly events: SecurityEvents,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async push(request: Request): Promise<{ request_uri: string; expires_in: number }> {
    const parameters = parametersOf(request);
    const client = await this.clients.authenticate(request, parameters);
    const refuse = (why: string) => new OAuthError('invalid_request', why);
    if (parameters.request || parameters.request_uri)
      throw refuse('request and request_uri are not accepted here');
    if (!parameters.response_type) throw refuse('response_type is required');
    if (parameters.response_type !== 'code')
      throw new OAuthError('unsupported_response_type', 'Only code is supported');
    if (parameters.response_mode && parameters.response_mode !== 'query')
      throw refuse('Only response_mode query is supported');
    const redirectUri = parameters.redirect_uri;
    if (!redirectUri || !client.redirectUris.some((uri) => matchesRedirectUri(uri, redirectUri)))
      throw refuse('redirect_uri is not registered');
    const codeChallenge = parameters.code_challenge;
    if (!codeChallenge || !/^[\w-]{43}$/.test(codeChallenge))
      throw refuse('A PKCE code_challenge is required');
    if (parameters.code_challenge_method !== 'S256')
      throw refuse('code_challenge_method must be S256');
    if (parameters.state && !STATE.test(parameters.state))
      throw refuse('state is limited to 512 ASCII characters');
    checkResource(parameters, this.config);
    const scopes = parseScopes(parameters.scope, client.scopes);
    const dpopJkt = await this.keyOf(request, parameters.dpop_jkt);

    const token = randomToken();
    await this.db.client.oAuthRequest.create({
      data: {
        handleHash: sha256(token),
        stage: 'pushed',
        clientId: client.id,
        redirectUri,
        scopes,
        state: parameters.state,
        codeChallenge,
        dpopJkt,
        expiresAt: after(PUSHED_SECONDS * 1000),
      },
    });
    return { request_uri: `${REQUEST_URI}${token}`, expires_in: PUSHED_SECONDS };
  }

  /** The key that the code will require (RFC 9449, 10). */
  private async keyOf(request: Request, declared: string | undefined): Promise<string | undefined> {
    if (declared && !/^[\w-]{43}$/.test(declared))
      throw new OAuthError('invalid_request', 'Invalid dpop_jkt');
    if (request.get('dpop') === undefined) return declared;
    const jkt = await this.dpop.verify(request);
    if (declared && declared !== jkt)
      throw new OAuthError('invalid_dpop_proof', 'dpop_jkt is not the key of the proof');
    return jkt;
  }

  /** Where the browser goes next. Nothing here is verified enough to send it to the application. */
  async begin(clientId: unknown, requestUri: unknown, session: CurrentSession | null) {
    const handle = await this.openRequest(clientId, requestUri, session);
    const path = `/oauth/consent?request=${handle ?? 'invalid'}`;
    return !handle || session
      ? `${this.config.WEB_URL}${path}`
      : `${this.config.WEB_URL}/login?returnTo=${encodeURIComponent(path)}`;
  }

  private async openRequest(
    clientId: unknown,
    requestUri: unknown,
    session: CurrentSession | null,
  ): Promise<string | null> {
    if (!isUuid(clientId) || typeof requestUri !== 'string' || !requestUri.startsWith(REQUEST_URI))
      return null;
    const handle = randomToken();
    // One command: the same request_uri opened twice at the same time works once.
    const { count } = await this.db.client.oAuthRequest.updateMany({
      where: {
        handleHash: sha256(requestUri.slice(REQUEST_URI.length)),
        stage: 'pushed',
        clientId,
        expiresAt: { gt: new Date() },
      },
      data: {
        handleHash: sha256(handle),
        stage: 'consent',
        userId: session?.userId,
        expiresAt: after(CONSENT),
      },
    });
    return count === 1 ? handle : null;
  }

  /** The request waiting for the decision of this person, who may also give it. */
  private async pending(handle: string, session: CurrentSession) {
    const where = {
      handleHash: sha256(handle),
      stage: 'consent',
      consumedAt: null,
      expiresAt: { gt: new Date() },
    };
    const { userId } = session;
    await this.db.client.oAuthRequest.updateMany({
      where: { ...where, userId: null },
      data: { userId },
    });
    const request = await this.db.client.oAuthRequest.findFirst({
      where: { ...where, userId },
      include: { client: true },
    });
    if (!request || request.client.disabledAt) throw new ApiError('not_found');
    const tenant = await this.memberships.find(userId, request.client.ownerId);
    if (!tenant) throw new ApiError('forbidden');
    if (tenant.requireMfa && !hasSecondFactor(session.methods)) throw new ApiError('mfa_required');
    return { request, tenant };
  }

  async view(handle: string, session: CurrentSession): Promise<ConsentView> {
    const { request, tenant } = await this.pending(handle, session);
    const user = await this.db.client.user.findUniqueOrThrow({ where: { id: session.userId } });
    const url = new URL(request.redirectUri);
    return {
      app: {
        name: request.client.name,
        // The host of a private scheme says nothing about who receives the answer.
        redirectHost: /^https?:$/.test(url.protocol) ? url.host : url.protocol.slice(0, -1),
      },
      tenantName: tenant.name,
      user: { name: user.name, email: user.email },
      scopes: (request.scopes as OAuthScope[]).map((scope) => ({
        scope,
        label: SCOPE_LABELS[scope],
      })),
    };
  }

  async decide(
    handle: string,
    session: CurrentSession,
    { decision }: ConsentBody,
    visitor: Visitor,
  ): Promise<ConsentResult> {
    const { request } = await this.pending(handle, session);
    // The access given lasts longer than the session. Refusing it needs no proof.
    if (decision === 'allow' && !isRecent(session)) throw new ApiError('reauthentication_required');
    const { userId } = session;
    const code = randomToken();
    const grant = await this.db.client.$transaction(async (tx) => {
      const { count } = await tx.oAuthRequest.updateMany({
        where: { id: request.id, consumedAt: null },
        data: { consumedAt: new Date() },
      });
      if (!count) throw new ApiError('not_found');
      if (decision === 'deny') return null;
      // Otherwise, a password reset at this moment would not see the new authorization.
      await this.sessions.hold(session, tx);
      return tx.oAuthGrant.create({
        data: {
          clientId: request.clientId,
          userId,
          grantedFor: request.client.ownerId,
          scopes: request.scopes,
          secondFactor: hasSecondFactor(session.methods),
          expiresAt: after(GRANT),
          codes: {
            create: {
              codeHash: sha256(code),
              redirectUri: request.redirectUri,
              codeChallenge: request.codeChallenge,
              dpopJkt: request.dpopJkt,
              expiresAt: after(CODE),
            },
          },
        },
      });
    });
    if (!grant) return { redirectTo: this.answer(request, { error: 'access_denied' }) };
    await this.events.record('app_authorized', userId, visitor, {
      clientId: request.clientId,
      grantId: grant.id,
    });
    return { redirectTo: this.answer(request, { code }) };
  }

  /** Added as text, so the registered address, with its own query, stays exactly as it was. */
  private answer({ redirectUri, state }: OAuthRequest, result: Record<string, string>): string {
    const query = new URLSearchParams({
      ...result,
      ...(state && { state }),
      // RFC 9207: the application sees which server answered.
      iss: this.config.WEB_URL,
    });
    return `${redirectUri}${redirectUri.includes('?') ? '&' : '?'}${query.toString()}`;
  }
}
