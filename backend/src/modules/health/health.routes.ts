import { Router, type Request, type Response } from 'express';
import { isMongoHealthy } from '../../config/database';
import { isRedisHealthy } from '../../config/redis';
import { isRustFSHealthy } from '../../config/storage';

export const healthRouter = Router();

/**
 * Liveness probe for the CareBridge API process.
 */
healthRouter.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    service: 'carebridge-api',
    timestamp: new Date().toISOString(),
  });
});

/**
 * Readiness probe checking MongoDB (required), Redis, and RustFS dependencies.
 */
healthRouter.get('/ready', async (_req: Request, res: Response) => {
  const mongodb = isMongoHealthy();
  const [redis, rustfs] = await Promise.all([isRedisHealthy(), isRustFSHealthy()]);

  const statusCode = mongodb ? 200 : 503;
  res.status(statusCode).json({
    status: mongodb ? 'ready' : 'not_ready',
    dependencies: {
      mongodb,
      redis,
      rustfs,
    },
  });
});
