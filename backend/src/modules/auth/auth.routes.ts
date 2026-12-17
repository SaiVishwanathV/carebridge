import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../common/middleware/auth';
import {
  REFRESH_COOKIE_NAME,
  createOidcAuthorizePayload,
  exchangeOAuthHandoff,
  getCurrentUserProfile,
  listActiveSessions,
  loginUser,
  logoutAllSessions,
  logoutCurrentSession,
  refreshAuthSession,
  registerUser,
  requestPasswordReset,
  resendVerificationEmail,
  resetPassword,
  revokeUserSessions,
  updateCurrentUserProfile,
  verifyOidcCallback,
  verifyUserEmail,
} from './auth.service';

const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters.')
    .max(40, 'Username must be at most 40 characters.')
    .regex(
      /^[a-zA-Z0-9_.-]+$/,
      'Username may only contain letters, numbers, underscores, dots, and hyphens.',
    )
    .transform((v) => v.toLowerCase()),
  email: z
    .string()
    .trim()
    .email('A valid email address is required.')
    .transform((v) => v.toLowerCase()),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120),
  phone: z.string().trim().min(6).max(20).optional(),
  role: z.enum(['PATIENT', 'INDEPENDENT_NURSE', 'AGENCY_OWNER']),
});

const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Email or username is required.'),
  password: z.string().min(1, 'Password is required.'),
});

const updateMeSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120).optional(),
    phone: z.string().trim().min(6, 'Phone must be at least 6 characters.').max(20).optional(),
  })
  .refine((data) => data.fullName !== undefined || data.phone !== undefined, {
    message: 'At least one field (fullName or phone) must be provided.',
  });

function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    fn(req, res, next).catch(next);
  };
}

export const authRouter = Router();
export const usersRouter = Router();

authRouter.post(
  '/register',
  asyncHandler(async (req, res) => {
    const input = registerSchema.parse(req.body);
    const result = await registerUser(input, req, res);
    res.status(201).json(result);
  }),
);

authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const input = loginSchema.parse(req.body);
    const result = await loginUser(input, req, res);
    res.status(200).json(result);
  }),
);

authRouter.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const cookieToken =
      typeof req.cookies?.[REFRESH_COOKIE_NAME] === 'string'
        ? req.cookies[REFRESH_COOKIE_NAME]
        : undefined;
    const bodyToken =
      typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : undefined;
    const result = await refreshAuthSession(cookieToken ?? bodyToken, req, res);
    res.status(200).json(result);
  }),
);

authRouter.post(
  '/logout',
  requireAuth,
  asyncHandler(async (req, res) => {
    const auth = req.auth!;
    await logoutCurrentSession(auth.userId, auth.sessionId, auth.role, req, res);
    res.status(200).json({ message: 'Logged out successfully.' });
  }),
);

authRouter.post(
  '/logout-all',
  requireAuth,
  asyncHandler(async (req, res) => {
    const auth = req.auth!;
    const revokedCount = await logoutAllSessions(auth.userId, auth.role, req, res);
    res.status(200).json({ message: 'All sessions have been revoked.', revokedCount });
  }),
);

authRouter.get(
  '/sessions',
  requireAuth,
  asyncHandler(async (req, res) => {
    const auth = req.auth!;
    const sessions = await listActiveSessions(auth.userId, auth.sessionId);
    res.status(200).json({ data: sessions });
  }),
);

authRouter.delete(
  '/sessions',
  requireAuth,
  asyncHandler(async (req, res) => {
    const auth = req.auth!;
    const targetSessionId =
      typeof req.query.sessionId === 'string'
        ? req.query.sessionId
        : typeof req.body?.sessionId === 'string'
          ? req.body.sessionId
          : undefined;
    const revokedCount = await revokeUserSessions(auth.userId, auth.sessionId, targetSessionId, res);
    res.status(200).json({
      message: targetSessionId ? 'Session revoked.' : 'All active sessions revoked.',
      revokedCount,
    });
  }),
);

authRouter.get(
  '/oauth/:provider/authorize',
  asyncHandler(async (req, res) => {
    const provider = String(req.params.provider ?? '');
    const redirectUri = typeof req.query.redirectUri === 'string' ? req.query.redirectUri : undefined;
    const role = typeof req.query.role === 'string' ? req.query.role : undefined;
    const payload = await createOidcAuthorizePayload(provider, redirectUri, role);
    res.status(200).json(payload);
  }),
);

authRouter.get(
  '/oauth/:provider/callback',
  asyncHandler(async (req, res) => {
    const provider = String(req.params.provider ?? '');
    const state = typeof req.query.state === 'string' ? req.query.state : undefined;
    const code = typeof req.query.code === 'string' ? req.query.code : undefined;
    const payload = await verifyOidcCallback(provider, state, code, req, res);
    if ('mode' in payload && payload.mode === 'redirect') {
      res.redirect(302, payload.redirectTo);
      return;
    }
    res.status(200).json(payload);
  }),
);

authRouter.post(
  '/oauth/exchange',
  asyncHandler(async (req, res) => {
    const body = z.object({ handoff: z.string().trim().min(1) }).parse(req.body);
    const auth = await exchangeOAuthHandoff(body.handoff);
    res.status(200).json(auth);
  }),
);

authRouter.post(
  '/verify-email',
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        email: z.string().email(),
        code: z.string().trim().optional(),
        token: z.string().trim().optional(),
      })
      .refine((v) => Boolean(v.code || v.token), {
        message: 'Either code or token is required.',
      })
      .parse(req.body);
    const user = await verifyUserEmail(body, req);
    res.status(200).json({ verified: true, user });
  }),
);

authRouter.post(
  '/resend-verification',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await resendVerificationEmail(req.auth!.userId);
    res.status(200).json(result);
  }),
);

authRouter.post(
  '/forgot-password',
  asyncHandler(async (req, res) => {
    const body = z.object({ email: z.string().email() }).parse(req.body);
    const result = await requestPasswordReset(body.email, req);
    res.status(200).json(result);
  }),
);

authRouter.post(
  '/reset-password',
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        email: z.string().email(),
        code: z.string().trim().optional(),
        token: z.string().trim().optional(),
        newPassword: z.string().min(8, 'Password must be at least 8 characters.').max(128),
      })
      .refine((v) => Boolean(v.code || v.token), {
        message: 'Either code or token is required.',
      })
      .parse(req.body);
    const result = await resetPassword(body, req);
    res.status(200).json(result);
  }),
);

usersRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await getCurrentUserProfile(req.auth!.userId);
    res.status(200).json(user);
  }),
);

usersRouter.patch(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const updates = updateMeSchema.parse(req.body);
    const user = await updateCurrentUserProfile(req.auth!.userId, updates, req);
    res.status(200).json(user);
  }),
);
