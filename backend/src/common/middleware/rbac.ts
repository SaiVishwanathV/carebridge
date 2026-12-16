import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '@carebridge/shared-types';
import { forbiddenError, unauthorizedError } from '../errors';

export const ADMIN_ROLES: UserRole[] = [
  'PLATFORM_ADMIN',
  'FINANCE_ADMIN',
  'AUDIT_ADMIN',
  'SECURITY_ADMIN',
];

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(unauthorizedError('AUTH_TOKEN_MISSING', 'Authentication is required.'));
      return;
    }
    if (!allowedRoles.includes(req.auth.role)) {
      next(
        forbiddenError(
          'FORBIDDEN_INSUFFICIENT_PERMISSIONS',
          `Role ${req.auth.role} is not authorized to perform this operation.`
        )
      );
      return;
    }
    next();
  };
}
