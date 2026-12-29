import { createHash, generateKeyPairSync, randomBytes, randomUUID, sign } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { WEB_URL } from './environment.ts';

const sha256 = (text: string) => createHash('sha256').update(text).digest('base64url');
const encoded = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

/** Where the program of the person waits for the answer, in any free port of the computer. */
async function listen() {
  let received: (answer: URLSearchParams) => void;
  const answer = new Promise<URLSearchParams>((resolve) => (received = resolve));
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://127.0.0.1');
    response.writeHead(200, { 'content-type': 'text/plain' }).end('Pronto');
    // The browser also asks for the icon.
    if (url.pathname === '/callback') received(url.searchParams);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return { server, answer, redirectUri: `http://127.0.0.1:${port}/callback` };
}

/**
 * An application of somebody else: it knows only its registration and the public addresses. Written
 * with nothing of the API nor its libraries, so that the two check each other.
 */
export async function openApplication(clientId: string, clientSecret?: string) {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const jwk = publicKey.export({ format: 'jwk' });
  const verifier = randomBytes(32).toString('base64url');
  const state = randomUUID();
  const { server, answer, redirectUri } = await listen();

  /** A DPoP proof (RFC 9449). */
  function proof(method: string, url: string, token?: string): string {
    const claims = {
      jti: randomUUID(),
      iat: Math.floor(Date.now() / 1000),
      htm: method,
      htu: url,
      ...(token && { ath: sha256(token) }),
    };
    const content = `${encoded({ typ: 'dpop+jwt', alg: 'ES256', jwk })}.${encoded(claims)}`;
    const signature = sign('sha256', Buffer.from(content), {
      key: privateKey,
      dsaEncoding: 'ieee-p1363',
    });
    return `${content}.${signature.toString('base64url')}`;
  }

  async function post<T>(name: string, form: Record<string, string>): Promise<T> {
    const url = `${WEB_URL}/api/oauth/${name}`;
    const basic = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        DPoP: proof('POST', url),
        ...(clientSecret && { Authorization: `Basic ${basic}` }),
      },
      body: new URLSearchParams({ ...(!clientSecret && { client_id: clientId }), ...form }),
    });
    const text = await response.text();
    if (!response.ok) throw new Error(`${name}: ${response.status} ${text}`);
    return JSON.parse(text) as T;
  }

  return {
    redirectUri,

    /** Pushes the request (RFC 9126) and gives the address that the person opens. */
    async authorizeUrl(scope: string): Promise<string> {
      const { request_uri } = await post<{ request_uri: string }>('par', {
        response_type: 'code',
        redirect_uri: redirectUri,
        scope,
        state,
        code_challenge: sha256(verifier),
        code_challenge_method: 'S256',
      });
      const query = new URLSearchParams({ client_id: clientId, request_uri });
      return `${WEB_URL}/api/oauth/authorize?${query.toString()}`;
    },

    /** Waits for the person to come back, and exchanges the code for the access token. */
    async accessToken(): Promise<string> {
      const received = await answer;
      if (received.get('state') !== state || received.get('iss') !== WEB_URL)
        throw new Error('The answer is not of this request');
      const code = received.get('code');
      if (!code) throw new Error(`No code: ${received.get('error')}`);
      const { access_token } = await post<{ access_token: string }>('token', {
        grant_type: 'authorization_code',
        code,
        code_verifier: verifier,
        redirect_uri: redirectUri,
      });
      return access_token;
    },

    get(path: string, token: string): Promise<Response> {
      const url = `${WEB_URL}${path}`;
      return fetch(url, {
        headers: { Authorization: `DPoP ${token}`, DPoP: proof('GET', url, token) },
      });
    },

    close: () => server.close(),
  };
}
