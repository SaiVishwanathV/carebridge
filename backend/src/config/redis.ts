import Redis from 'ioredis';
import { env } from './env';
import { logger } from '../common/logger';

let redisClient: Redis | null = null;

export function getRedisClient(): Redis {
  if (!redisClient) {
    redisClient = new Redis(env.REDIS_URL, {
      maxRetriesPerRequest: 2,
      lazyConnect: true,
      retryStrategy(times) {
        if (times > 5) return null;
        return Math.min(times * 200, 2000);
      },
    });
    redisClient.on('error', (err) => {
      logger.warn({ err: err.message }, 'Redis client error');
    });
    redisClient.on('connect', () => {
      logger.info('Connected to Redis');
    });
  }
  return redisClient;
}

export async function isRedisHealthy(): Promise<boolean> {
  try {
    const client = getRedisClient();
    const pong = await client.ping();
    return pong === 'PONG';
  } catch {
    return false;
  }
}

/** Drops cached marketplace listings so profile and verification changes show at once. */
export async function invalidateMarketplaceCache(): Promise<void> {
  try {
    const client = getRedisClient();
    const keys = await client.keys('cb:marketplace:providers:*');
    if (keys.length) await client.del(...keys);
  } catch (err) {
    logger.warn({ err }, 'Failed to invalidate marketplace cache');
  }
}

export async function disconnectRedis(): Promise<void> {
  if (redisClient) {
    await redisClient.quit();
    redisClient = null;
  }
}
