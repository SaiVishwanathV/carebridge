import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env';
import { requestIdMiddleware } from './common/middleware/requestId';
import { rateLimit } from './common/middleware/rateLimit';
import { errorHandler, notFoundError } from './common/errors';
import { authRouter, usersRouter } from './modules/auth/auth.routes';
import { patientsRouter } from './modules/patients/patients.routes';
import { nursesRouter } from './modules/nurses/nurses.routes';
import { agenciesRouter } from './modules/agencies/agencies.routes';
import { servicesRouter } from './modules/services/services.routes';
import { marketplaceRouter } from './modules/marketplace/marketplace.routes';
import { documentsRouter } from './modules/documents/documents.routes';
import { bookingsRouter } from './modules/bookings/bookings.routes';
import { paymentsRouter } from './modules/payments/payments.routes';
import { adminRouter } from './modules/admin/admin.routes';
import { healthRouter } from './modules/health/health.routes';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(requestIdMiddleware);
  app.use(helmet());
  app.use(
    cors({
      origin: env.FRONTEND_URL,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  // Rate limiting (Redis-backed with in-memory fallback)
  app.use('/api/v1/auth/login', rateLimit({ windowSeconds: 60, maxRequests: 10, keyPrefix: 'auth_login' }));
  app.use('/api/v1/auth/register', rateLimit({ windowSeconds: 60, maxRequests: 10, keyPrefix: 'auth_register' }));
  app.use('/api/v1/auth/refresh', rateLimit({ windowSeconds: 60, maxRequests: 30, keyPrefix: 'auth_refresh' }));
  app.use('/api/v1/auth/forgot-password', rateLimit({ windowSeconds: 60, maxRequests: 5, keyPrefix: 'auth_forgot' }));
  app.use('/api/v1/auth/reset-password', rateLimit({ windowSeconds: 60, maxRequests: 5, keyPrefix: 'auth_reset' }));
  app.use('/api/v1', rateLimit({ windowSeconds: 60, maxRequests: 120, keyPrefix: 'api_global' }));

  // Mount /api/v1 routers
  app.use('/api/v1', healthRouter);
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/users', usersRouter);
  app.use('/api/v1/patients', patientsRouter);
  app.use('/api/v1/nurses', nursesRouter);
  app.use('/api/v1/agencies', agenciesRouter);
  app.use('/api/v1/services', servicesRouter);
  app.use('/api/v1/marketplace', marketplaceRouter);
  app.use('/api/v1/documents', documentsRouter);
  app.use('/api/v1/bookings', bookingsRouter);
  app.use('/api/v1/payments', paymentsRouter);
  app.use('/api/v1/admin', adminRouter);

  app.use((_req, _res, next) => {
    next(notFoundError('API endpoint not found.'));
  });

  app.use(errorHandler);

  return app;
}
