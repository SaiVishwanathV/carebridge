import { describe, expect, it } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import type { UserRole } from '@carebridge/shared-types';
import { createApp } from '../src/app';
import { env } from '../src/config/env';

const app = createApp();

function signTestToken(role: UserRole, userId = '507f1f77bcf86cd799439011'): string {
  return jwt.sign(
    {
      userId,
      role,
      sessionId: 'test-session-id',
      email: `${role.toLowerCase()}@carebridge.test`,
    },
    env.JWT_ACCESS_SECRET,
    { expiresIn: '15m' },
  );
}

describe('CareBridge API Contract Tests', () => {
  it('1. GET /api/v1/health returns 200 with service status and X-Request-ID header', async () => {
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.headers['x-request-id']).toBeTruthy();
    expect(res.body).toMatchObject({
      status: 'ok',
      service: 'carebridge-api',
    });
    expect(typeof res.body.timestamp).toBe('string');
  });

  it('2. GET /api/v1/nonexistent returns 404 RFC 9457 ProblemDetails', async () => {
    const res = await request(app).get('/api/v1/nonexistent');

    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.body).toMatchObject({
      status: 404,
      code: 'RESOURCE_NOT_FOUND',
      instance: '/api/v1/nonexistent',
    });
    expect(typeof res.body.type).toBe('string');
    expect(typeof res.body.title).toBe('string');
    expect(typeof res.body.detail).toBe('string');
    expect(typeof res.body.requestId).toBe('string');
    expect(typeof res.body.timestamp).toBe('string');
  });

  it('3. GET /api/v1/admin/dashboard without token returns 401 AUTH_TOKEN_MISSING', async () => {
    const res = await request(app).get('/api/v1/admin/dashboard');

    expect(res.status).toBe(401);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.body).toMatchObject({
      status: 401,
      code: 'AUTH_TOKEN_MISSING',
    });
  });

  it('4. GET /api/v1/admin/dashboard with PATIENT token returns 403 FORBIDDEN_INSUFFICIENT_PERMISSIONS', async () => {
    const token = signTestToken('PATIENT');
    const res = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.body).toMatchObject({
      status: 403,
      code: 'FORBIDDEN_INSUFFICIENT_PERMISSIONS',
    });
  });

  it('5. POST /api/v1/auth/register with invalid email and short password returns 400 VALIDATION_ERROR', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      email: 'not-an-email',
      password: '123',
      fullName: 'Test User',
      role: 'PATIENT',
    });

    expect(res.status).toBe(400);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.body).toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
    });
    expect(Array.isArray(res.body.errors)).toBe(true);
    expect(res.body.errors.length).toBeGreaterThan(0);
  });

  it('6. POST /api/v1/bookings without token returns 401 AUTH_TOKEN_MISSING', async () => {
    const res = await request(app).post('/api/v1/bookings').send({});

    expect(res.status).toBe(401);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.body).toMatchObject({
      status: 401,
      code: 'AUTH_TOKEN_MISSING',
    });
  });

  it('7. POST /api/v1/bookings with INDEPENDENT_NURSE token returns 403 FORBIDDEN_INSUFFICIENT_PERMISSIONS', async () => {
    const token = signTestToken('INDEPENDENT_NURSE');
    const res = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${token}`)
      .send({});

    expect(res.status).toBe(403);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.body).toMatchObject({
      status: 403,
      code: 'FORBIDDEN_INSUFFICIENT_PERMISSIONS',
    });
  });

  it('8. PATCH /api/v1/nurses/me without token returns 401 AUTH_TOKEN_MISSING', async () => {
    const res = await request(app).patch('/api/v1/nurses/me').send({});

    expect(res.status).toBe(401);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.body).toMatchObject({
      status: 401,
      code: 'AUTH_TOKEN_MISSING',
    });
  });

  it('9. GET /api/v1/documents without token returns 401 AUTH_TOKEN_MISSING', async () => {
    const res = await request(app).get('/api/v1/documents');

    expect(res.status).toBe(401);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.body).toMatchObject({
      status: 401,
      code: 'AUTH_TOKEN_MISSING',
    });
  });

  it('10. GET /api/v1/payments/transactions without token returns 401 AUTH_TOKEN_MISSING', async () => {
    const res = await request(app).get('/api/v1/payments/transactions');

    expect(res.status).toBe(401);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.body).toMatchObject({
      status: 401,
      code: 'AUTH_TOKEN_MISSING',
    });
  });

  it('11. POST /api/v1/auth/forgot-password with invalid email returns 400 VALIDATION_ERROR', async () => {
    const res = await request(app).post('/api/v1/auth/forgot-password').send({
      email: 'not-an-email',
    });

    expect(res.status).toBe(400);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.body).toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
    });
  });

  it('12. POST /api/v1/auth/reset-password without code or token returns 400 VALIDATION_ERROR', async () => {
    const res = await request(app).post('/api/v1/auth/reset-password').send({
      email: 'patient@carebridge.test',
      newPassword: 'new-password-123',
    });

    expect(res.status).toBe(400);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.body).toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
    });
  });

  it("13. GET /api/v1/auth/oauth/google/authorize returns S256 code challenge", async () => {
    const res = await request(app).get('/api/v1/auth/oauth/google/authorize');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      provider: 'google',
      codeChallengeMethod: 'S256',
    });
  });
});
