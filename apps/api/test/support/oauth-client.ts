import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import type { ConsentResult, CreateAppBody, CreatedApp } from '@app/shared';
import {
  calculateJwkThumbprint,
  type CryptoKey,
  exportJWK,
  generateKeyPair,
  type JWK,
  type JWTPayload,
  SignJWT,
} from 'jose';
import request, { type Response } from 'supertest';
import { sha256 } from '../../src/crypto/crypto.service.js';
import { type Browser, type TestApp, WEB_URL } from './app.js';

/** `undefined` takes out what would be sent. */
type Values = Record<string, string | undefined>;
type Method = 'get' | 'post' | 'patch' | 'delete';

export interface Tokens {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  scope: string;
}

export interface DpopKey {
  privateKey: CryptoKey;
  jwk: JWK;
  jkt: string;
}

export async function createKey(alg = 'ES256'): Promise<DpopKey> {
  const { privateKey, publicKey } = await generateKeyPair(alg, { extractable: true });
  const jwk = await exportJWK(publicKey);
  return { privateKey, jwk: { ...jwk, alg }, jkt: await calculateJwkThumbprint(jwk) };
}

/** What a proof says when it is right. A test changes one thing of it. */
export const proofClaims = (method: string, path: string, token?: string): JWTPayload => ({
  jti: randomUUID(),
  iat: Math.floor(Date.now() / 1000),
  htm: method.toUpperCase(),
  htu: `${WEB_URL}${path}`,
  ...(token && { ath: sha256(token) }),
});

export const signProof = (claims: JWTPayload, { privateKey, jwk }: DpopKey): Promise<string> =>
  new SignJWT(claims)
    .setProtectedHeader({ typ: 'dpop+jwt', alg: jwk.alg ?? 'ES256', jwk })
    .sign(privateKey);

const defined = (values: Values) =>
  Object.fromEntries(
    Object.entries(values).filter((entry): entry is [string, string] => entry[1] !== undefined),
  );

/** An application of somebody else, which only knows the public addresses. It has no cookies. */
export class OAuthClient {
  readonly verifier = randomBytes(32).toString('base64url');
  private readonly ip = `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`;

  private constructor(
    private readonly app: TestApp,
    readonly registered: CreatedApp,
    readonly key: DpopKey,
  ) {}

  /** `browser` is of somebody who manages the applications of the tenant in use. */
  static async register(
    app: TestApp,
    browser: Browser,
    kind: CreateAppBody['kind'],
    change: Partial<CreateAppBody> = {},
  ): Promise<OAuthClient> {
    const response = await browser.post('/api/tenant/apps', {
      name: 'Aplicativo de teste',
      kind,
      redirectUris: ['https://client.example/callback'],
      scopes: ['profile:read', 'members:read', 'items:read', 'items:write'],
      ...change,
    });
    if (response.status !== 201) throw new Error(`Application refused: ${response.text}`);
    return new OAuthClient(app, response.body as CreatedApp, await createKey());
  }

  get id(): string {
    return this.registered.id;
  }

  get basic(): string {
    const { id, clientSecret } = this.registered;
    return `Basic ${Buffer.from(`${id}:${clientSecret}`).toString('base64')}`;
  }

  /** A request to the protocol, authenticated and with a proof, except for what the test changes. */
  async post(name: string, form: Values | URLSearchParams, headers: Values = {}) {
    const path = `/api/oauth/${name}`;
    const secret = this.registered.clientSecret;
    const body =
      form instanceof URLSearchParams
        ? form
        : new URLSearchParams(defined({ ...(!secret && { client_id: this.id }), ...form }));
    return request(this.app.nest.getHttpServer())
      .post(path)
      .set(
        defined({
          'X-Forwarded-For': this.ip,
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: secret ? this.basic : undefined,
          DPoP: await signProof(proofClaims('post', path), this.key),
          ...headers,
        }),
      )
      .send(body.toString());
  }

  push(change: Values = {}, headers?: Values): Promise<Response> {
    const form = {
      response_type: 'code',
      redirect_uri: this.registered.redirectUris[0],
      scope: this.registered.scopes.join(' '),
      state: 'state-of-the-client',
      code_challenge: sha256(this.verifier),
      code_challenge_method: 'S256',
      ...change,
    };
    return this.post('par', form, headers);
  }

  /** The address that the application opens in the browser of the person. */
  async authorizePath(change?: Values, headers?: Values): Promise<string> {
    const pushed = await this.push(change, headers);
    if (pushed.status !== 201) throw new Error(`PAR refused: ${pushed.text}`);
    const { request_uri } = pushed.body as { request_uri: string };
    return `/api/oauth/authorize?${new URLSearchParams({ client_id: this.id, request_uri }).toString()}`;
  }

  /** Opens the consent of a new request in this browser, and gives its address in the API. */
  async openConsent(browser: Browser, change?: Values, headers?: Values): Promise<string> {
    const { location } = (await browser.get(await this.authorizePath(change, headers))).headers;
    const handle = new URL(location ?? '').searchParams.get('request');
    return `/api/oauth/consent/${handle}`;
  }

  /** The person allows, and the code comes back. */
  async authorize(browser: Browser, change?: Values, headers?: Values): Promise<string> {
    const consent = await this.openConsent(browser, change, headers);
    const decided = await browser.post(consent, { decision: 'allow' });
    if (decided.status !== 200) throw new Error(`Consent refused: ${decided.text}`);
    const code = new URL((decided.body as ConsentResult).redirectTo).searchParams.get('code');
    if (!code) throw new Error('No code came back');
    return code;
  }

  exchange(code: string, change: Values = {}, headers?: Values): Promise<Response> {
    const form = {
      grant_type: 'authorization_code',
      code,
      code_verifier: this.verifier,
      redirect_uri: this.registered.redirectUris[0],
      ...change,
    };
    return this.post('token', form, headers);
  }

  refresh(refreshToken: string, change: Values = {}, headers?: Values): Promise<Response> {
    const form = { grant_type: 'refresh_token', refresh_token: refreshToken, ...change };
    return this.post('token', form, headers);
  }

  /** The whole way, until the first tokens. */
  async connect(browser: Browser, change?: Values): Promise<Tokens> {
    const response = await this.exchange(await this.authorize(browser, change));
    if (response.status !== 200) throw new Error(`Code refused: ${response.text}`);
    return response.body as Tokens;
  }

  async credentials(method: Method, path: string, token: string) {
    return {
      Authorization: `DPoP ${token}`,
      DPoP: await signProof(proofClaims(method, path, token), this.key),
    };
  }

  /** A request to the API with exactly these headers. */
  send(method: Method, path: string, headers: Record<string, string>, body?: object) {
    return request(this.app.nest.getHttpServer())[method](path).set(headers).send(body);
  }

  async call(method: Method, path: string, token: string, body?: object): Promise<Response> {
    return this.send(method, path, await this.credentials(method, path, token), body);
  }
}
