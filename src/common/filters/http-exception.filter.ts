import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  isDrizzleQueryError,
  resolveDrizzlePublicMessage,
} from '../utils/drizzle-error.util';

function drizzleCauseDetails(error: Error): string | undefined {
  const withCause = error as Error & { cause?: unknown };
  if (!(withCause.cause instanceof Error)) {
    return undefined;
  }
  const pg = withCause.cause as Error & { code?: string };
  const code = pg.code ? ` [${pg.code}]` : '';
  return `${pg.message}${code}`;
}

@Catch()
export class GlobalHttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalHttpExceptionFilter.name);

  constructor(private readonly isProduction: boolean) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    let message = 'Internal server error';
    let statusOverride: number | undefined;
    let extraFields: Record<string, unknown> = {};

    if (exception instanceof HttpException) {
      const body = exception.getResponse();
      if (typeof body === 'string') {
        message = body;
      } else if (body && typeof body === 'object') {
        const record = body as Record<string, unknown>;
        if ('message' in record) {
          const raw = record.message;
          message = Array.isArray(raw)
            ? raw.join(', ')
            : typeof raw === 'string'
              ? raw
              : message;
        }

        const {
          message: _message,
          statusCode: _statusCode,
          error: _error,
          ...rest
        } = record;
        extraFields = rest;
      }
    } else if (isDrizzleQueryError(exception)) {
      const resolved = resolveDrizzlePublicMessage(
        exception,
        this.isProduction,
      );
      message = resolved.message;
      statusOverride = resolved.status;
    } else if (!this.isProduction && exception instanceof Error) {
      const causeLine = drizzleCauseDetails(exception);
      message = causeLine ?? exception.message;
    }

    const responseStatus = statusOverride ?? status;

    if (responseStatus >= 500) {
      const causeLine =
        exception instanceof Error ? drizzleCauseDetails(exception) : undefined;
      this.logger.error(
        `${request.method} ${request.url} ${responseStatus}${
          causeLine ? ` — ${causeLine}` : ''
        }`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    response.status(responseStatus).json({
      statusCode: responseStatus,
      message,
      ...extraFields,
      path: request.url,
      timestamp: new Date().toISOString(),
    });
  }
}
