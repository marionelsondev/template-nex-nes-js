const LOOPBACK = new Set(['127.0.0.1', '[::1]']);

/** A program opened by a link, such as `com.example.app:/callback`: RFC 8252 asks for the dot. */
const PRIVATE_SCHEME = /^[a-z][a-z0-9+-]*(\.[a-z0-9+-]+)+:$/;

/** Why an address cannot be registered (in Portuguese), or null when it can. */
export function redirectUriProblem(value: string): string | null {
  // The text is compared as it is, so it cannot hide anything that a browser reads another way.
  if (!/^[\x21-\x7e]+$/.test(value) || /[\\*]/.test(value) || !URL.canParse(value))
    return 'Informe um endereço completo, sem espaços nem curingas.';
  const url = new URL(value);
  if (value.includes('#')) return 'O endereço não pode ter #.';
  if (url.username || url.password) return 'O endereço não pode ter usuário nem senha.';
  // `https:host`, `https:///host` or `127.1` would open an address that is not the one written.
  if (/^https?:$/.test(url.protocol) && !value.toLowerCase().startsWith(url.origin))
    return 'Escreva o endereço por extenso, como https://exemplo.com/retorno.';
  if (url.protocol === 'https:' || PRIVATE_SCHEME.test(url.protocol)) return null;
  if (url.protocol === 'http:')
    return LOOPBACK.has(url.hostname)
      ? null
      : 'Use https. Um programa no computador da pessoa usa http://127.0.0.1.';
  return 'Use https, http://127.0.0.1 ou um esquema próprio com ponto, como com.exemplo.app:/.';
}

const LOOPBACK_ORIGIN = /^(http:\/\/(?:127\.0\.0\.1|\[::1\]))(?::\d{1,5})?(?=[/?]|$)/;

/** Exact text. Only the port of a program on the computer of the person may vary (RFC 8252, 7.3). */
export function matchesRedirectUri(registered: string, asked: string): boolean {
  if (registered === asked) return true;
  if (!LOOPBACK_ORIGIN.test(registered) || !URL.canParse(asked)) return false;
  return registered.replace(LOOPBACK_ORIGIN, '$1') === asked.replace(LOOPBACK_ORIGIN, '$1');
}
