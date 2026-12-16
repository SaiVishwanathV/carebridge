import { getRedisClient } from '../../config/redis';
import { AppError } from '../../common/errors';

const WINDOW_SECONDS = 15 * 60;
const MAX_PER_ACCOUNT = 5;
const MAX_PER_IP = 20;

const memory = new Map<string, { count: number; expiresAt: number }>();

function keys(ip: string, identifier: string): [string, number][] {
  return [
    [`cb:login_fail:acct:${ip}:${identifier}`, MAX_PER_ACCOUNT],
    [`cb:login_fail:ip:${ip}`, MAX_PER_IP],
  ];
}

async function readCount(key: string): Promise<number> {
  try {
    return Number((await getRedisClient().get(key)) ?? 0);
  } catch {
    const entry = memory.get(key);
    return entry && entry.expiresAt > Date.now() ? entry.count : 0;
  }
}

export async function assertLoginAllowed(ip: string, identifier: string): Promise<void> {
  for (const [key, max] of keys(ip, identifier)) {
    if ((await readCount(key)) >= max) {
      throw new AppError({
        status: 429,
        code: 'RATE_LIMITED',
        typeSuffix: '/errors/rate-limited',
        title: 'Too Many Requests',
        detail: 'Too many failed sign-in attempts. Please try again in 15 minutes.',
      });
    }
  }
}

export async function recordLoginFailure(ip: string, identifier: string): Promise<void> {
  for (const [key] of keys(ip, identifier)) {
    try {
      const redis = getRedisClient();
      if ((await redis.incr(key)) === 1) await redis.expire(key, WINDOW_SECONDS);
    } catch {
      const count = await readCount(key);
      memory.set(key, { count: count + 1, expiresAt: Date.now() + WINDOW_SECONDS * 1000 });
    }
  }
}

export async function clearLoginFailures(ip: string, identifier: string): Promise<void> {
  const [accountKey] = keys(ip, identifier)[0];
  memory.delete(accountKey);
  try {
    await getRedisClient().del(accountKey);
  } catch {
    // Redis unavailable: the in-memory entry is already cleared.
  }
}
