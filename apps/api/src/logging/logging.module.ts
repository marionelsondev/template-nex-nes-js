import { randomUUID } from 'node:crypto';
import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { APP_CONFIG, type AppConfig } from '../config/config.module.js';

/** The query carries codes and states of a sign-in: the log keeps only the path. */
export function withoutQuery<T extends { url?: string; query?: unknown }>(request: T): T {
  return { ...request, url: request.url?.split('?', 1)[0], query: undefined };
}

/** The id a proxy gave to the request, when it is one: anybody can write this header. */
export const requestIdOf = (incoming: unknown): string =>
  typeof incoming === 'string' && /^[\w-]{1,64}$/.test(incoming) ? incoming : randomUUID();

@Module({
  imports: [
    LoggerModule.forRootAsync({
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => ({
        pinoHttp: {
          level: config.LOG_LEVEL,
          genReqId: (request, response) => {
            const id = requestIdOf(request.headers['x-request-id']);
            response.setHeader('x-request-id', id);
            return id;
          },
          serializers: { req: withoutQuery },
          redact: {
            paths: [
              'req.headers.authorization',
              'req.headers.cookie',
              'req.headers.dpop',
              'req.headers.referer',
              'res.headers["set-cookie"]',
              'res.headers.location',
            ],
            censor: '[REDACTED]',
          },
          transport:
            config.NODE_ENV === 'development'
              ? {
                  target: 'pino-pretty',
                  options: { singleLine: true, translateTime: 'SYS:HH:MM:ss' },
                }
              : undefined,
        },
      }),
    }),
  ],
})
export class LoggingModule {}
