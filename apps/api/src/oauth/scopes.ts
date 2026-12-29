import { OAUTH_SCOPES, type OAuthScope } from '@app/shared';
import type { AppConfig } from '../config/config.module.js';
import type { OAuthParameters } from './client-auth.service.js';
import { OAuthError } from './oauth-error.js';

/** What the consent screen says for each scope. A new scope does not compile without its text. */
export const SCOPE_LABELS: Readonly<Record<OAuthScope, string>> = {
  'profile:read': 'Ver o seu nome, o seu e-mail e a organização',
  'members:read': 'Ver quem faz parte da organização',
  'items:read': 'Ver os itens da organização',
  'items:write': 'Criar, alterar e excluir itens da organização',
};

/** The scopes of a request, all of them among the `allowed` ones. */
export function parseScopes(value: string | undefined, allowed: readonly string[]): OAuthScope[] {
  const asked = new Set(value?.split(' ').filter(Boolean));
  const scopes = OAUTH_SCOPES.filter((scope) => asked.has(scope) && allowed.includes(scope));
  if (!asked.size || scopes.length !== asked.size)
    throw new OAuthError('invalid_scope', 'A scope is missing, unknown or not allowed');
  return scopes;
}

/** RFC 8707: tokens of this server only serve this API. */
export function checkResource({ resource }: OAuthParameters, config: AppConfig): void {
  if (resource && resource !== config.WEB_URL && resource !== `${config.WEB_URL}/`)
    throw new OAuthError('invalid_target', 'Unknown resource');
}
