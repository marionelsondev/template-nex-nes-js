import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { ApiError } from '../common/api-error.js';

/** The protocol of OAuth: called by servers and applications with a form, and reads no cookie. */
const PROTOCOL = /^\/api\/oauth\/(par|token|revoke|introspect)$/;
const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

const hasBody = (request: Request) =>
  Number(request.get('content-length') ?? 0) > 0 || request.get('transfer-encoding') !== undefined;

/**
 * Refuses what another site makes the browser send (CSRF), over the SameSite of the cookies. The
 * browser writes these headers, and a page cannot change them. Only JSON is read, which a form of
 * another site cannot send.
 */
export function sameSiteOnly(webOrigin: string): RequestHandler {
  return (request: Request, _response: Response, next: NextFunction) => {
    if (SAFE.has(request.method) || PROTOCOL.test(request.path)) return next();
    if (hasBody(request) && !request.is('application/json'))
      throw new ApiError('validation_failed', { message: 'Envie os dados em JSON.' });
    // An application with its own token, outside of a browser: there is no cookie to abuse.
    if (request.get('authorization') && !request.headers.cookie) return next();
    const origin = request.get('origin');
    const site = request.get('sec-fetch-site');
    const known = origin !== undefined || site !== undefined;
    if (
      !known ||
      (origin !== undefined && origin !== webOrigin) ||
      (site !== undefined && site !== 'same-origin')
    )
      throw new ApiError('cross_site_request');
    next();
  };
}
