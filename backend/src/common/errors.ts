import type { FieldError, ProblemDetails } from '@carebridge/shared-types';
import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { ERROR_CODES, type ErrorCode } from './errorCodes';
import { logger } from './logger';

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly status: number;
  public readonly title: string;
  public readonly errors?: FieldError[];

  constructor(code: ErrorCode, detail: string, errors?: FieldError[]) {
    super(detail);
    this.code = code;
    this.status = ERROR_CODES[code].status;
    this.title = ERROR_CODES[code].title;
    this.errors = errors;
  }
}

export function validationError(errors: FieldError[], detail = 'One or more request fields failed validation.'): AppError {
  return new AppError('VALIDATION_ERROR', detail, errors);
}

export function unauthorizedError(code: ErrorCode = 'AUTH_TOKEN_INVALID', detail = 'Authentication is required or token is invalid.'): AppError {
  return new AppError(code, detail);
}

export function forbiddenError(
  code: ErrorCode = 'FORBIDDEN_INSUFFICIENT_PERMISSIONS',
  detail = 'You do not have permission to perform this action.'
): AppError {
  return new AppError(code, detail);
}

export function notFoundError(detail = 'The requested resource was not found.'): AppError {
  return new AppError('RESOURCE_NOT_FOUND', detail);
}

export function conflictError(code: ErrorCode = 'RESOURCE_CONFLICT', detail = 'Resource conflict occurred.'): AppError {
  return new AppError(code, detail);
}

/** Maps errors thrown by Express and Mongoose onto catalogue codes. */
function toAppError(err: unknown): AppError | null {
  if (err instanceof AppError) return err;
  if (err instanceof ZodError) {
    return validationError(
      err.issues.map((issue) => ({
        field: issue.path.join('.') || 'body',
        location: 'body',
        code: 'VALIDATION_ERROR',
        message: issue.message,
      }))
    );
  }
  const e = err as { type?: string; code?: unknown; name?: string };
  if (e?.type === 'entity.parse.failed') return new AppError('INVALID_JSON', 'The request body is not valid JSON.');
  if (e?.type === 'entity.too.large') return new AppError('PAYLOAD_TOO_LARGE', 'The request body is too large.');
  if (e?.name === 'CastError') return validationError([], 'An identifier in the request has the wrong format.');
  if (e?.code === 11000) return conflictError('RESOURCE_CONFLICT', 'That record already exists.');
  return null;
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  const requestId = (req.headers['x-request-id'] as string) || 'req_unknown';
  let appError = toAppError(err);
  if (!appError) {
    logger.error({ err, requestId, path: req.originalUrl }, 'Unhandled server error');
    appError = new AppError('INTERNAL_SERVER_ERROR', 'An unexpected error occurred. Please contact support with the requestId.');
  }

  const body: ProblemDetails = {
    type: `https://api.carebridge.local/errors/${appError.code.toLowerCase().replace(/_/g, '-')}`,
    title: appError.title,
    status: appError.status,
    detail: appError.message,
    instance: req.originalUrl,
    code: appError.code,
    requestId,
    timestamp: new Date().toISOString(),
    ...(appError.errors?.length ? { errors: appError.errors } : {}),
  };
  res.status(appError.status).type('application/problem+json').json(body);
}
