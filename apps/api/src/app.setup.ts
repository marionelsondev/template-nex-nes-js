import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { Logger } from 'nestjs-pino';
import { sameSiteOnly } from './access/same-site.js';
import { ApiExceptionFilter } from './common/api-exception.filter.js';
import { APP_CONFIG, type AppConfig } from './config/config.module.js';
import { runInRequestScope } from './database/context.js';

/** Longer than a proxy keeps a free connection, or one could close just as a request arrives. */
const KEEP_ALIVE_MS = 95_000;

function safeHeaders(_request: Request, response: Response, next: NextFunction): void {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('Referrer-Policy', 'no-referrer');
  response.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  next();
}

/** Used by main.ts and by the tests, on an application created with `bodyParser: false`. */
export function configureApp(app: NestExpressApplication): void {
  const config = app.get<AppConfig>(APP_CONFIG);
  app.useLogger(app.get(Logger));
  app.setGlobalPrefix('api', {
    exclude: ['.well-known/oauth-authorization-server', '.well-known/oauth-protected-resource'],
  });
  app.disable('x-powered-by');
  app.disable('etag');
  app.set('trust proxy', config.TRUSTED_PROXY_HOPS);
  app.getHttpServer().keepAliveTimeout = KEEP_ALIVE_MS;
  app.useGlobalFilters(new ApiExceptionFilter());
  app.use(safeHeaders);
  app.use(sameSiteOnly(config.WEB_URL));
  app.useBodyParser('json', { limit: '64kb' });
  // Only the protocol of OAuth gets here with a form (same-site.ts).
  app.useBodyParser('urlencoded', { limit: '16kb', extended: false });
  app.use((_request: Request, _response: Response, next: NextFunction) => runInRequestScope(next));
  app.enableShutdownHooks();
}
