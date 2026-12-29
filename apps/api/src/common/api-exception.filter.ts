import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { ApiErrorBody, ApiErrorCode } from '@app/shared';
import type { Response } from 'express';
import { Prisma } from '../generated/prisma/client.js';
import { ApiError, errorBody } from './api-error.js';

const BY_STATUS: Record<number, ApiErrorCode> = {
  401: 'unauthenticated',
  403: 'forbidden',
  404: 'not_found',
  409: 'conflict',
  429: 'too_many_requests',
};

function toBody(exception: unknown): ApiErrorBody {
  if (exception instanceof ApiError) return exception.getResponse() as ApiErrorBody;
  // Two writes at the same time, or a unique value that already exists.
  if (
    exception instanceof Prisma.PrismaClientKnownRequestError &&
    (exception.code === 'P2002' || exception.code === 'P2034')
  )
    return errorBody('conflict');
  const status =
    exception instanceof HttpException
      ? exception.getStatus()
      : // Errors of Express (body too large, malformed JSON) carry the status.
        (exception as { status?: unknown } | null)?.status;
  if (typeof status !== 'number' || status < 400 || status > 499)
    return errorBody('internal_error');
  return errorBody(BY_STATUS[status] ?? 'validation_failed', {}, status);
}

/** Every error leaves as `ApiErrorBody`. A 5xx goes to the log and says nothing to who asked. */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const body = toBody(exception);
    if (body.statusCode >= 500) this.logger.error(describe(exception));
    if (response.headersSent) return;
    if (body.retryAfter) response.setHeader('Retry-After', body.retryAfter);
    response.status(body.statusCode).json(body);
  }
}

/** The message of a Prisma error repeats the arguments of the query, so only its code is kept. */
export function describe(error: unknown): string {
  if (error instanceof Prisma.PrismaClientKnownRequestError) return `Prisma ${error.code}`;
  if (error instanceof Error && error.name.startsWith('PrismaClient')) return error.name;
  return error instanceof Error ? (error.stack ?? error.message) : 'Unknown error';
}
