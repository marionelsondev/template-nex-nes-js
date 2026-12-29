import { matchesRedirectUri, redirectUriProblem } from './redirect-uri.js';

describe('redirectUriProblem', () => {
  it.each([
    'https://app.example.com/callback',
    'https://app.example.com:8443/callback?from=template',
    'https://App.Example.com/callback',
    'http://127.0.0.1/callback',
    'http://127.0.0.1:4567/callback',
    'http://[::1]/callback',
    'com.example.app:/callback',
  ])('accepts %s', (uri) => expect(redirectUriProblem(uri)).toBeNull());

  it.each([
    ['relative', '/callback'],
    ['userinfo that looks like the host', 'https://app.example.com@evil.example/callback'],
    ['empty userinfo', 'https://@evil.example/callback'],
    ['userinfo in a private scheme', 'com.example.app://user@host/callback'],
    ['backslash read as slash', 'https://evil.example\\@app.example.com/callback'],
    ['wildcard host', 'https://*.example.com/callback'],
    ['wildcard path', 'https://app.example.com/*'],
    ['fragment', 'https://app.example.com/callback#part'],
    ['empty fragment', 'https://app.example.com/callback#'],
    ['space', 'https://app.example.com/call back'],
    ['line break', 'https://app.example.com/\ncallback'],
    ['letter that looks like another', 'https://аpp.example.com/callback'],
    ['http on the network', 'http://app.example.com/callback'],
    ['localhost, which a DNS may answer', 'http://localhost:3000/callback'],
    ['host that starts like the loopback', 'http://127.0.0.1.evil.example/callback'],
    ['short form of the loopback', 'http://127.1/callback'],
    ['missing slashes', 'https:app.example.com/callback'],
    ['too many slashes', 'https:///app.example.com/callback'],
    ['encoded host', 'https://%61pp.example.com/callback'],
    ['scheme without a dot', 'myapp:/callback'],
    ['javascript', 'javascript:alert(1)'],
    ['data', 'data:text/html,x'],
  ])('refuses: %s', (_why, uri) => expect(redirectUriProblem(uri)).not.toBeNull());
});

describe('matchesRedirectUri', () => {
  const web = 'https://app.example.com/callback';

  it('accepts the same text', () => expect(matchesRedirectUri(web, web)).toBe(true));

  it.each([
    'https://app.example.com:8443/callback',
    'https://app.example.com:443/callback',
    'https://app.example.com/callback/',
    'https://app.example.com/callback?next=x',
    'https://app.example.com/callback/../other',
    'https://app.example.com/Callback',
    'https://app.example.com@evil.example/callback',
    'https://app.example.com.evil.example/callback',
    'http://app.example.com/callback',
    'https://evil.example/callback',
  ])('refuses %s for a registered https address', (asked) =>
    expect(matchesRedirectUri(web, asked)).toBe(false),
  );

  it.each([
    ['http://127.0.0.1/callback', 'http://127.0.0.1:51004/callback'],
    ['http://127.0.0.1:3000/callback', 'http://127.0.0.1:51004/callback'],
    ['http://[::1]/callback', 'http://[::1]:51004/callback'],
    ['http://127.0.0.1', 'http://127.0.0.1:51004'],
  ])('lets only the port of the loopback vary: %s, %s', (registered, asked) =>
    expect(matchesRedirectUri(registered, asked)).toBe(true),
  );

  it.each([
    'http://127.0.0.1:51004/other',
    'http://127.0.0.1:51004/a/../callback',
    'http://127.0.0.1:51004/callback?x=1',
    'http://127.0.0.1:51004/callback#x',
    'http://127.0.0.1:99999/callback',
    'http://127.0.0.1:80@evil.example/callback',
    'http://127.0.0.1.evil.example/callback',
    'http://localhost:51004/callback',
    'http://[::1]:51004/callback',
    'https://127.0.0.1:51004/callback',
  ])('refuses %s for a registered loopback address', (asked) =>
    expect(matchesRedirectUri('http://127.0.0.1/callback', asked)).toBe(false),
  );
});
