import { getRedisClient } from '../../config/redis';

/** Counters that protect the 6-digit email codes, independent of the caller's IP. */
const MAX_GUESSES_PER_CODE = 5;
const MAX_CODES_PER_HOUR = 5;

const memory = new Map<string, { count: number; expiresAt: number }>();

async function increment(key: string, ttlSeconds: number): Promise<number> {
  try {
    const redis = getRedisClient();
    if (redis.status === 'ready') {
      const count = await redis.incr(key);
      if (count === 1) await redis.expire(key, ttlSeconds);
      return count;
    }
  } catch {
    // fall through to memory
  }
  const entry = memory.get(key);
  if (entry && entry.expiresAt > Date.now()) return ++entry.count;
  memory.set(key, { count: 1, expiresAt: Date.now() + ttlSeconds * 1000 });
  return 1;
}

/** Counts a guess before it is checked, so parallel requests cannot slip past. */
export async function allowCodeGuess(codeKey: string, ttlSeconds: number): Promise<boolean> {
  return (await increment(`${codeKey}:guesses`, ttlSeconds)) <= MAX_GUESSES_PER_CODE;
}

export async function allowNewCode(codeKey: string): Promise<boolean> {
  return (await increment(`${codeKey}:issued`, 3600)) <= MAX_CODES_PER_HOUR;
}

export async function resetCodeGuesses(codeKey: string): Promise<void> {
  const key = `${codeKey}:guesses`;
  memory.delete(key);
  try {
    const redis = getRedisClient();
    if (redis.status === 'ready') await redis.del(key);
  } catch {
    // Redis unavailable: the in-memory entry is already cleared.
  }
}
