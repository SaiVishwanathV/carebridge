import type { FieldError, ProblemDetails } from '@carebridge/shared-types';
import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { logger } from './logger';

export class AppError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly typeSuffix: string;
  public readonly title: string;
  public readonly errors?: FieldError[];

  constructor(opts: {
    status: number;
    code: string;
    typeSuffix: string;
    title: string;
    detail: string;
    errors?: FieldError[];
  }) {
    super(opts.detail);
    this.status = opts.status;
    this.code = opts.code;
    this.typeSuffix = opts.typeSuffix;
    this.title = opts.title;
    this.errors = opts.errors;
  }
}

export function validationError(errors: FieldError[], detail = 'One or more request fields failed validation.'): AppError {
  return new AppError({
    status: 400,
    code: 'VALIDATION_ERROR',
    typeSuffix: '/errors/validation-error',
    title: 'Validation Failed',
    detail,
    errors,
  });
}

export function unauthorizedError(code = 'AUTH_TOKEN_INVALID', detail = 'Authentication is required or token is invalid.'): AppError {
  return new AppError({
    status: 401,
    code,
    typeSuffix: `/errors/${code.toLowerCase().replace(/_/g, '-')}`,
    title: 'Unauthorized',
    detail,
  });
}

export function forbiddenError(
  code = 'FORBIDDEN_INSUFFICIENT_PERMISSIONS',
  detail = 'You do not have permission to perform this action.'
): AppError {
  return new AppError({
    status: 403,
    code,
    typeSuffix: '/errors/forbidden',
    title: 'Forbidden',
    detail,
  });
}

export function notFoundError(detail = 'The requested resource was not found.'): AppError {
  return new AppError({
    status: 404,
    code: 'RESOURCE_NOT_FOUND',
    typeSuffix: '/errors/not-found',
    title: 'Not Found',
    detail,
  });
}

export function conflictError(
  code: 'RESOURCE_CONFLICT' | 'INVALID_STATE_TRANSITION' | 'IDEMPOTENCY_CONFLICT' = 'RESOURCE_CONFLICT',
  detail = 'Resource conflict occurred.'
): AppError {
  return new AppError({
    status: 409,
    code,
    typeSuffix: `/errors/${code.toLowerCase().replace(/_/g, '-')}`,
    title: 'Conflict',
    detail,
  });
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  const requestId = (req.headers['x-request-id'] as string) || 'req_unknown';
  const timestamp = new Date().toISOString();

  if (err instanceof AppError) {
    const body: ProblemDetails = {
      type: `https://api.carebridge.local${err.typeSuffix}`,
      title: err.title,
      status: err.status,
      detail: err.message,
      instance: req.originalUrl,
      code: err.code,
      requestId,
      timestamp,
      ...(err.errors ? { errors: err.errors } : {}),
    };
    res.status(err.status).type('application/problem+json').json(body);
    return;
  }

  if (err instanceof ZodError) {
    const fieldErrors: FieldError[] = err.issues.map((issue) => ({
      field: issue.path.join('.') || 'body',
      location: 'body',
      code: 'VALIDATION_ERROR',
      message: issue.message,
    }));
    const body: ProblemDetails = {
      type: 'https://api.carebridge.local/errors/validation-error',
      title: 'Validation Failed',
      status: 400,
      detail: 'One or more request fields failed validation.',
      instance: req.originalUrl,
      code: 'VALIDATION_ERROR',
      requestId,
      timestamp,
      errors: fieldErrors,
    };
    res.status(400).type('application/problem+json').json(body);
    return;
  }

  logger.error({ err, requestId, path: req.originalUrl }, 'Unhandled server error');
  const body: ProblemDetails = {
    type: 'https://api.carebridge.local/errors/internal-server-error',
    title: 'Internal Server Error',
    status: 500,
    detail: 'An unexpected error occurred. Please contact support with the requestId.',
    instance: req.originalUrl,
    code: 'INTERNAL_SERVER_ERROR',
    requestId,
    timestamp,
  };
  res.status(500).type('application/problem+json').json(body);
}
