import type { NextFunction, Request, Response } from 'express';
import { getRedisClient } from '../../config/redis';
import { AppError } from '../errors';

interface RateLimitOptions {
  windowSeconds: number;
  maxRequests: number;
  keyPrefix: string;
}

const memoryBuckets = new Map<string, { count: number; resetAt: number }>();

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

export function rateLimit(opts: RateLimitOptions) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const ip = getClientIp(req);
    const key = `cb:rl:${opts.keyPrefix}:${ip}`;
    let currentCount = 0;
    let ttlSeconds = opts.windowSeconds;

    try {
      const redis = getRedisClient();
      if (redis.status === 'ready') {
        currentCount = await redis.incr(key);
        if (currentCount === 1) {
          await redis.expire(key, opts.windowSeconds);
        } else {
          const ttl = await redis.ttl(key);
          if (ttl > 0) ttlSeconds = ttl;
        }
      } else {
        throw new Error('Redis not ready');
      }
    } catch {
      const now = Date.now();
      const existing = memoryBuckets.get(key);
      if (!existing || existing.resetAt <= now) {
        memoryBuckets.set(key, { count: 1, resetAt: now + opts.windowSeconds * 1000 });
        currentCount = 1;
      } else {
        existing.count += 1;
        currentCount = existing.count;
        ttlSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      }
    }

    res.setHeader('X-RateLimit-Limit', String(opts.maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, opts.maxRequests - currentCount)));

    if (currentCount > opts.maxRequests) {
      res.setHeader('Retry-After', String(ttlSeconds));
      next(
        new AppError({
          status: 429,
          code: 'RATE_LIMIT_EXCEEDED',
          typeSuffix: '/errors/rate-limit-exceeded',
          title: 'Too Many Requests',
          detail: `Rate limit exceeded. Retry after ${ttlSeconds} seconds.`,
        })
      );
      return;
    }

    next();
  };
}
