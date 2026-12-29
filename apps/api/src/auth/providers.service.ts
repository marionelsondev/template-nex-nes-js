import { Inject, Injectable, Logger } from '@nestjs/common';
import type { AuthOptions } from '@app/shared';
import type { Request, Response } from 'express';
import * as oidc from 'openid-client';
import type { CurrentSession } from '../access/principal.js';
import { ApiError } from '../common/api-error.js';
import { visitorOf } from '../common/visitor.js';
import { APP_CONFIG, type AppConfig } from '../config/config.module.js';
import { AuthDatabase } from '../database/auth-database.js';
import { Prisma } from '../generated/prisma/client.js';
import { AuthService } from './auth.service.js';
import { type FlowPayloads, FlowsService } from './flows.service.js';
import { RateLimitService } from './rate-limit.service.js';
import { SecurityEvents } from './security-events.service.js';
import { isRecent, SessionsService } from './sessions.service.js';
import { lockPerson } from './turn.js';

type Purpose = FlowPayloads['provider']['purpose'];
type ProviderError = 'provider_failed' | 'provider_email_unverified' | 'account_exists';

class ProviderFailure extends Error {
  constructor(readonly code: ProviderError) {
    super(code);
  }
}

interface Provider {
  id: string;
  name: string;
  issuer: URL;
  clientId: string;
  clientSecret: string;
}

interface Profile {
  issuer: string;
  subject: string;
  email: string | null;
  emailVerified: boolean;
  /** The provider is who gives out this address, so its word is worth the inbox itself. */
  authoritative: boolean;
  name: string;
}

const RECENT_LOGIN_SECONDS = 300;

@Injectable()
export class ProvidersService {
  private readonly logger = new Logger(ProvidersService.name);
  private readonly providers: Provider[];
  private readonly discovered = new Map<string, Promise<oidc.Configuration>>();

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly db: AuthDatabase,
    private readonly auth: AuthService,
    private readonly flows: FlowsService,
    private readonly sessions: SessionsService,
    private readonly limits: RateLimitService,
    private readonly events: SecurityEvents,
  ) {
    const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = config;
    const { OIDC_ISSUER, OIDC_CLIENT_ID, OIDC_CLIENT_SECRET } = config;
    this.providers = [];
    if (GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET)
      this.providers.push({
        id: 'google',
        name: 'Google',
        issuer: new URL('https://accounts.google.com'),
        clientId: GOOGLE_CLIENT_ID,
        clientSecret: GOOGLE_CLIENT_SECRET,
      });
    if (OIDC_ISSUER && OIDC_CLIENT_ID && OIDC_CLIENT_SECRET)
      this.providers.push({
        id: 'sso',
        name: config.OIDC_NAME ?? 'SSO',
        issuer: new URL(OIDC_ISSUER),
        clientId: OIDC_CLIENT_ID,
        clientSecret: OIDC_CLIENT_SECRET,
      });
  }

  options(): AuthOptions {
    return { providers: this.providers.map(({ id, name }) => ({ id, name })) };
  }

  private find(id: string): Provider {
    const provider = this.providers.find((candidate) => candidate.id === id);
    if (!provider) throw new ApiError('not_found');
    return provider;
  }

  private configurationOf(provider: Provider): Promise<oidc.Configuration> {
    let configuration = this.discovered.get(provider.id);
    if (!configuration) {
      configuration = oidc.discovery(
        provider.issuer,
        provider.clientId,
        undefined,
        oidc.ClientSecretPost(provider.clientSecret),
        {
          execute: [
            // Without this the library trusts only TLS, and does not look at the signature.
            oidc.enableNonRepudiationChecks,
            // Only for a provider of tests: env.ts refuses http in production.
            ...(provider.issuer.protocol === 'http:' ? [oidc.allowInsecureRequests] : []),
          ],
        },
      );
      this.discovered.set(provider.id, configuration);
      // A failure is not kept: the next person tries again.
      configuration.catch(() => this.discovered.delete(provider.id));
    }
    return configuration;
  }

  private callbackUrl(provider: Provider): string {
    return `${this.config.WEB_URL}/api/auth/provider/${provider.id}/callback`;
  }

  /** The address of the provider to send the browser to. */
  async start(
    request: Request,
    response: Response,
    id: string,
    purpose: Purpose,
    returnTo: string,
  ): Promise<string> {
    const provider = this.find(id);
    await this.limits.hitIp('provider:ip', visitorOf(request).ip);
    const session = purpose === 'sign_in' ? null : await this.sessions.find(request);
    if (purpose !== 'sign_in') {
      // Another site must not make a signed-in person start linking an account.
      if (request.get('sec-fetch-site') === 'cross-site') throw new ApiError('cross_site_request');
      if (!session) throw new ApiError('unauthenticated');
      if (purpose === 'link' && !isRecent(session)) throw new ApiError('reauthentication_required');
    }
    let configuration: oidc.Configuration;
    try {
      configuration = await this.configurationOf(provider);
    } catch (error) {
      this.logger.error(
        `Provider ${id} unavailable: ${error instanceof Error ? error.message : '?'}`,
      );
      return this.failure('provider_failed', purpose, returnTo);
    }
    const verifier = oidc.randomPKCECodeVerifier();
    const state = oidc.randomState();
    const nonce = oidc.randomNonce();
    await this.flows.start(response, 'provider', {
      provider: id,
      purpose,
      returnTo,
      verifier,
      state,
      nonce,
      sessionId: session?.id ?? null,
    });
    const url = oidc.buildAuthorizationUrl(configuration, {
      redirect_uri: this.callbackUrl(provider),
      scope: 'openid email profile',
      code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
      code_challenge_method: 'S256',
      state,
      nonce,
      ...(purpose === 'reauthenticate'
        ? { prompt: 'login', max_age: '0' }
        : { prompt: 'select_account' }),
    });
    return url.href;
  }

  private failure(error: ProviderError, purpose: Purpose, returnTo: string): string {
    if (purpose === 'sign_in')
      return `/login?${new URLSearchParams({ error, returnTo }).toString()}`;
    const url = new URL(returnTo, this.config.WEB_URL);
    url.searchParams.set('error', error);
    return url.pathname + url.search;
  }

  /** What the provider answered. Returns the path of the web to go to. */
  async finish(request: Request, response: Response, id: string): Promise<string> {
    const provider = this.find(id);
    await this.limits.hitIp('provider:ip', visitorOf(request).ip);
    let flow;
    try {
      flow = await this.flows.find(request, 'provider');
      if (flow.payload.provider !== id) throw new ApiError('flow_expired');
      await this.flows.consume(response, flow);
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      return this.failure('provider_failed', 'sign_in', '/');
    }
    const { purpose, returnTo } = flow.payload;
    try {
      const profile = await this.exchange(request, provider, flow.payload);
      if (purpose === 'sign_in') {
        const userId = await this.accountOf(provider, profile, request);
        const step = await this.auth.enter(request, response, userId, {
          method: 'fed',
          issuer: profile.issuer,
          subject: profile.subject,
        });
        return step.next === 'mfa'
          ? `/login?${new URLSearchParams({ step: 'mfa', returnTo }).toString()}`
          : returnTo;
      }
      const session = await this.sessions.find(request);
      // The person who comes back has to be who left.
      if (!session || session.id !== flow.payload.sessionId)
        throw new ProviderFailure('provider_failed');
      if (purpose === 'link') await this.link(session, provider, profile, request);
      else await this.reauthenticate(response, session, profile, request);
      return returnTo;
    } catch (error) {
      const code = error instanceof ProviderFailure ? error.code : 'provider_failed';
      if (!(error instanceof ProviderFailure))
        // The message of the library does not carry tokens; the cause may.
        this.logger.warn(`Provider ${id} refused: ${error instanceof Error ? error.message : '?'}`);
      return this.failure(code, purpose, returnTo);
    }
  }

  private async exchange(
    request: Request,
    provider: Provider,
    flow: FlowPayloads['provider'],
  ): Promise<Profile> {
    const configuration = await this.configurationOf(provider);
    const current = new URL(this.callbackUrl(provider));
    current.search = new URL(request.originalUrl, this.config.WEB_URL).search;
    // Checks state, iss, PKCE, nonce, and the signature, issuer, audience and dates of the id_token.
    const tokens = await oidc.authorizationCodeGrant(configuration, current, {
      pkceCodeVerifier: flow.verifier,
      expectedState: flow.state,
      expectedNonce: flow.nonce,
      idTokenExpected: true,
      // Google does not say when the person signed in there.
      ...(flow.purpose === 'reauthenticate' &&
        provider.id !== 'google' && { maxAge: RECENT_LOGIN_SECONDS }),
    });
    const claims = tokens.claims();
    if (!claims) throw new ProviderFailure('provider_failed');
    const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
    const email = text(claims.email).toLowerCase().slice(0, 254) || null;
    return {
      issuer: claims.iss,
      subject: claims.sub,
      email,
      emailVerified: claims.email_verified === true,
      authoritative:
        provider.id === 'google' &&
        claims.email_verified === true &&
        (Boolean(email?.endsWith('@gmail.com')) || Boolean(text(claims.hd))),
      name:
        text(claims.name)
          // Every colon: taking out only `://` could leave another one in its place.
          .replace(/[\p{Cc}<>:]/gu, '')
          .slice(0, 120) ||
        email?.split('@')[0] ||
        'Sem nome',
    };
  }

  /**
   * The account of who signs in. The key is issuer + subject, never the e-mail. An existing account is
   * linked alone only when the provider owns the address; otherwise the person signs in as before and
   * links it in the settings, or whoever controls a lax provider would take the account.
   */
  private async accountOf(provider: Provider, profile: Profile, request: Request): Promise<string> {
    const { issuer, subject, email } = profile;
    const known = await this.db.client.externalIdentity.findUnique({
      where: { issuer_subject: { issuer, subject } },
      include: { user: true },
    });
    if (known) {
      if (known.user.disabledAt) throw new ProviderFailure('provider_failed');
      await this.db.client.externalIdentity.update({
        where: { id: known.id },
        data: { lastUsedAt: new Date(), email },
      });
      return known.userId;
    }
    if (!email || !profile.emailVerified) throw new ProviderFailure('provider_email_unverified');
    const existing = await this.db.client.user.findUnique({
      where: { email },
      include: { identities: { where: { provider: provider.id } } },
    });
    const identity = { provider: provider.id, issuer, subject, email };
    if (existing) {
      if (existing.disabledAt || !profile.authoritative || existing.identities.length)
        throw new ProviderFailure('account_exists');
      await this.db.client.externalIdentity.create({ data: { ...identity, userId: existing.id } });
      await this.events.record('identity_linked', existing.id, visitorOf(request), {
        provider: provider.id,
      });
      return existing.id;
    }
    const user = await this.db.client.user.create({
      data: { email, name: profile.name, identities: { create: identity } },
    });
    await this.events.record('account_created', user.id, visitorOf(request));
    return user.id;
  }

  private async link(
    session: CurrentSession,
    provider: Provider,
    profile: Profile,
    request: Request,
  ): Promise<void> {
    const { issuer, subject, email } = profile;
    const { userId } = session;
    try {
      await this.db.client.$transaction(async (tx) => {
        await lockPerson(tx, userId);
        // Otherwise, a password reset at this moment would not see the new account.
        await this.sessions.hold(session, tx);
        await tx.externalIdentity.create({
          data: { userId, provider: provider.id, issuer, subject, email },
        });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
        throw new ProviderFailure('account_exists');
      throw error;
    }
    await this.events.record('identity_linked', userId, visitorOf(request), {
      provider: provider.id,
    });
  }

  private async reauthenticate(
    response: Response,
    session: CurrentSession,
    { issuer, subject }: Profile,
    request: Request,
  ): Promise<void> {
    const user = await this.db.client.user.findUnique({
      where: { id: session.userId },
      include: { password: true, totp: true, identities: { where: { issuer, subject } } },
    });
    // With a password or an authenticator, those are the proof: the browser of who left it open is
    // usually signed in to the provider too.
    if (!user?.identities.length || user.password || user.totp?.confirmedAt)
      throw new ProviderFailure('provider_failed');
    await this.sessions.renew(response, session, { provedBy: 'fed' });
    await this.events.record('reauthenticated', user.id, visitorOf(request));
  }
}
