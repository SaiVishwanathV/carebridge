import { createApp } from './app';
import { env } from './config/env';
import { connectMongoDB, disconnectMongoDB } from './config/database';
import { disconnectRedis, getRedisClient } from './config/redis';
import { ensureBucketExists } from './config/storage';
import { verifyMailer } from './config/mailer';
import { seedDatabase } from './db/seed/seed';
import { logger } from './common/logger';
import { startOutboxRelay } from './modules/notifications/outboxRelay';

async function start() {
  await connectMongoDB();
  await seedDatabase();

  try {
    const redis = getRedisClient();
    await redis.connect();
  } catch (err) {
    logger.warn({ err }, 'Redis initial connect failed; continuing with fallback');
  }

  await ensureBucketExists();
  void verifyMailer();

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT }, 'CareBridge API server listening');
  });

  const stopRelay = startOutboxRelay();

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Graceful shutdown initiated');
    server.close(async () => {
      await stopRelay().catch(() => undefined);
      await disconnectMongoDB();
      await disconnectRedis();
      process.exit(0);
    });
    setTimeout(() => {
      logger.error('Forced shutdown after timeout');
      process.exit(1);
    }, 10000).unref();
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

start().catch((err) => {
  logger.error({ err }, 'Fatal startup error');
  process.exit(1);
});
