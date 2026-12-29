import { Controller, Get, Inject } from '@nestjs/common';
import { brand, OAUTH_SCOPES } from '@app/shared';
import { Public } from '../access/decorators.js';
import { APP_CONFIG, type AppConfig } from '../config/config.module.js';
import { DPOP_ALGORITHMS } from './dpop.service.js';

/** Where an application discovers everything by itself (RFC 8414 and RFC 9728). */
@Public()
@Controller('.well-known')
export class MetadataController {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  @Get('oauth-authorization-server')
  authorizationServer() {
    const issuer = this.config.WEB_URL;
    const endpoint = (name: string) => `${issuer}/api/oauth/${name}`;
    const clientAuthentication = ['none', 'client_secret_basic'];
    return {
      issuer,
      authorization_endpoint: endpoint('authorize'),
      pushed_authorization_request_endpoint: endpoint('par'),
      require_pushed_authorization_requests: true,
      token_endpoint: endpoint('token'),
      token_endpoint_auth_methods_supported: clientAuthentication,
      revocation_endpoint: endpoint('revoke'),
      revocation_endpoint_auth_methods_supported: clientAuthentication,
      introspection_endpoint: endpoint('introspect'),
      introspection_endpoint_auth_methods_supported: ['client_secret_basic'],
      response_types_supported: ['code'],
      response_modes_supported: ['query'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256'],
      dpop_signing_alg_values_supported: DPOP_ALGORITHMS,
      authorization_response_iss_parameter_supported: true,
      scopes_supported: OAUTH_SCOPES,
      protected_resources: [issuer],
    };
  }

  @Get('oauth-protected-resource')
  protectedResource() {
    return {
      resource: this.config.WEB_URL,
      resource_name: brand.name,
      authorization_servers: [this.config.WEB_URL],
      scopes_supported: OAUTH_SCOPES,
      // Empty says that no plain Bearer token enters: only DPoP.
      bearer_methods_supported: [],
      dpop_signing_alg_values_supported: DPOP_ALGORITHMS,
      dpop_bound_access_tokens_required: true,
    };
  }
}
