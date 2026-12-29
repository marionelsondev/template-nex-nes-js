import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiError } from '../common/api-error.js';
import { describe } from '../common/api-exception.filter.js';

export type OAuthErrorCode =
  | 'invalid_request'
  | 'invalid_client'
  | 'invalid_grant'
  | 'invalid_scope'
  | 'invalid_dpop_proof'
  | 'invalid_target'
  | 'invalid_token'
  | 'unsupported_grant_type'
  | 'unsupported_response_type';

/** The error format of the protocol (RFC 6749, 5.2), in English like the rest of it. */
export class OAuthError extends Error {
  constructor(
    readonly code: OAuthErrorCode,
    readonly description: string,
  ) {
    super(`${code}: ${description}`);
  }
}

@Catch()
export class OAuthErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(OAuthErrorFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    if (exception instanceof OAuthError) {
      const unauthorized = exception.code === 'invalid_client';
      if (unauthorized) response.setHeader('WWW-Authenticate', 'Basic realm="oauth"');
      response
        .status(unauthorized ? HttpStatus.UNAUTHORIZED : HttpStatus.BAD_REQUEST)
        .json({ error: exception.code, error_description: exception.description });
      return;
    }
    if (exception instanceof ApiError && exception.code === 'too_many_requests') {
      const { retryAfter = 60 } = exception.getResponse() as { retryAfter?: number };
      response.setHeader('Retry-After', retryAfter);
      response
        .status(HttpStatus.TOO_MANY_REQUESTS)
        .json({ error: 'temporarily_unavailable', error_description: 'Too many requests' });
      return;
    }
    this.logger.error(describe(exception));
    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ error: 'server_error' });
  }
}
