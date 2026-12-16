import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { UserRole } from '@carebridge/shared-types';
import { env } from '../../config/env';
import { unauthorizedError } from '../errors';

export interface AuthContext {
  userId: string;
  role: UserRole;
  sessionId: string;
  email: string;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookieToken = req.cookies?.cb_access_token;
  if (typeof cookieToken === 'string' && cookieToken.trim()) {
    return cookieToken.trim();
  }
  return null;
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    next(unauthorizedError('AUTH_TOKEN_MISSING', 'Authorization token is required.'));
    return;
  }

  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as jwt.JwtPayload & AuthContext;
    if (!decoded.userId || !decoded.role) {
      next(unauthorizedError('AUTH_TOKEN_INVALID', 'Invalid token payload.'));
      return;
    }
    req.auth = {
      userId: decoded.userId,
      role: decoded.role,
      sessionId: decoded.sessionId,
      email: decoded.email,
    };
    next();
  } catch {
    next(unauthorizedError('AUTH_TOKEN_INVALID', 'Access token is invalid or expired.'));
  }
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    next();
    return;
  }
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as jwt.JwtPayload & AuthContext;
    if (decoded.userId && decoded.role) {
      req.auth = {
        userId: decoded.userId,
        role: decoded.role,
        sessionId: decoded.sessionId,
        email: decoded.email,
      };
    }
  } catch {
    // ignore invalid optional token
  }
  next();
}
