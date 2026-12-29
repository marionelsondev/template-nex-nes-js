import { createHash, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';

export const CLIENT = { id: 'client-of-tests', secret: 'secret-of-tests' };

export interface Answer {
  /** Over the claims of a good id_token. `undefined` takes one out. */
  claims?: Record<string, unknown>;
  /** Signs with a key that is not in the JWKS, under the name of the one that is. */
  forged?: boolean;
  /** Over the parameters of a good return to the callback. */
  callback?: Record<string, string>;
}

/**
 * A small OpenID Connect provider. There is no sign-in screen: `authorize` plays the person there. The
 * token endpoint checks what a real one checks, so a request of the API that is wrong fails here.
 */
export async function createOidcProvider(options: { issuer?: string } = {}) {
  const alg = 'RS256';
  const [good, bad] = await Promise.all([generateKeyPair(alg), generateKeyPair(alg)]);
  const jwk = { ...(await exportJWK(good.publicKey)), kid: 'one', alg, use: 'sig' };
  const codes = new Map<string, { query: URLSearchParams; answer: Answer }>();
  let exchanges = 0;

  async function exchange(form: URLSearchParams): Promise<object | null> {
    exchanges++;
    const { query, answer } = codes.get(form.get('code') ?? '') ?? {};
    codes.delete(form.get('code') ?? '');
    const challenge = createHash('sha256')
      .update(form.get('code_verifier') ?? '')
      .digest('base64url');
    if (
      !query ||
      form.get('client_id') !== CLIENT.id ||
      form.get('client_secret') !== CLIENT.secret ||
      form.get('redirect_uri') !== query.get('redirect_uri') ||
      challenge !== query.get('code_challenge')
    )
      return null;
    const now = Math.floor(Date.now() / 1000);
    const idToken = await new SignJWT({
      iss: issuer,
      aud: CLIENT.id,
      nonce: query.get('nonce'),
      iat: now,
      exp: now + 300,
      auth_time: now,
      email_verified: true,
      ...answer?.claims,
    })
      .setProtectedHeader({ alg, kid: jwk.kid })
      .sign(answer?.forged ? bad.privateKey : good.privateKey);
    return { access_token: randomUUID(), token_type: 'Bearer', expires_in: 300, id_token: idToken };
  }

  const server = createServer((request, response) => {
    const send = (status: number, body: object) =>
      response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
    if (request.url === '/.well-known/openid-configuration')
      return send(200, {
        issuer,
        authorization_endpoint: `${issuer}/authorize`,
        token_endpoint: `${issuer}/token`,
        jwks_uri: `${issuer}/jwks`,
        response_types_supported: ['code'],
        subject_types_supported: ['public'],
        id_token_signing_alg_values_supported: [alg],
        authorization_response_iss_parameter_supported: true,
      });
    if (request.url === '/jwks') return send(200, { keys: [jwk] });
    if (request.url !== '/token') return send(404, {});
    let body = '';
    request.on('data', (chunk: Buffer) => (body += chunk.toString()));
    return request.on('end', () => {
      void exchange(new URLSearchParams(body)).then((tokens) =>
        tokens ? send(200, tokens) : send(400, { error: 'invalid_grant' }),
      );
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const issuer = options.issuer ?? address;

  return {
    /** Where it listens, which is not the issuer when it plays another one. */
    address,
    issuer,
    /** How many times a code was presented. */
    exchanges: () => exchanges,
    /** The person proves who they are there. Gives the path of the API they come back to. */
    authorize: (location: string, answer: Answer = {}): string => {
      const url = new URL(location);
      if (url.origin + url.pathname !== `${issuer}/authorize`)
        throw new Error(`Not an address of this provider: ${location}`);
      const code = randomUUID();
      codes.set(code, { query: url.searchParams, answer });
      const back = new URL(url.searchParams.get('redirect_uri') ?? '');
      const state = url.searchParams.get('state') ?? '';
      const query = new URLSearchParams({ code, state, iss: issuer, ...answer.callback });
      return `${back.pathname}?${query.toString()}`;
    },
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}

export type OidcProvider = Awaited<ReturnType<typeof createOidcProvider>>;
