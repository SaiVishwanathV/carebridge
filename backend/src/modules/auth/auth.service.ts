import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { Request, Response } from 'express';
import type { AuthTokenResponse, AuthUserDTO, UserRole } from '@carebridge/shared-types';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../../config/env';
import { getRedisClient } from '../../config/redis';
import { sendMail } from '../../config/mailer';
import { escapeHtml } from '../../common/escapeHtml';
import { allowCodeGuess, allowNewCode, resetCodeGuesses } from './codeLimits';
import { logger } from '../../common/logger';
import {
  conflictError,
  forbiddenError,
  notFoundError,
  unauthorizedError,
  validationError,
} from '../../common/errors';
import {
  AgencyModel,
  ExternalIdentityModel,
  LoginSecurityEventModel,
  NurseProfileModel,
  PatientProfileModel,
  RefreshTokenModel,
  SessionModel,
  UserModel,
  type UserDocument,
} from '../../models';
import { recordAuditEvent } from '../audit/audit.service';
import { assertLoginAllowed, clearLoginFailures, recordLoginFailure } from './loginThrottle';

export const REFRESH_COOKIE_NAME = 'cb_refresh_token';
export const OAUTH_PROVIDERS = ['google', 'apple', 'oidc'] as const;
export type OAuthProvider = (typeof OAUTH_PROVIDERS)[number];

type OAuthRegisterRole = 'PATIENT' | 'INDEPENDENT_NURSE' | 'AGENCY_OWNER';

interface OidcStatePayload {
  provider: OAuthProvider;
  nonce: string;
  codeVerifier: string;
  redirectUri: string;
  role: OAuthRegisterRole;
  createdAt: number;
}

const inMemoryOidcStore = new Map<string, { payload: OidcStatePayload; expiresAt: number }>();
const inMemoryOAuthHandoffStore = new Map<string, { auth: AuthTokenResponse; expiresAt: number }>();

function isGoogleOAuthConfigured(): boolean {
  return Boolean(
    env.GOOGLE_CLIENT_ID &&
      env.GOOGLE_CLIENT_SECRET &&
      !env.GOOGLE_CLIENT_ID.startsWith('replace_with_') &&
      !env.GOOGLE_CLIENT_SECRET.startsWith('replace_with_'),
  );
}

export function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function parseDurationToSeconds(expr: string, fallbackSeconds = 900): number {
  const trimmed = expr.trim();
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed);
  }
  const match = /^(\d+)([smhd])$/i.exec(trimmed);
  if (!match) {
    return fallbackSeconds;
  }
  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers: Record<string, number> = {
    s: 1,
    m: 60,
    h: 3600,
    d: 86400,
  };
  return amount * (multipliers[unit] ?? 60);
}

export function getClientIp(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

export function getUserAgent(req: Request): string {
  const ua = req.headers['user-agent'];
  return typeof ua === 'string' && ua.trim() ? ua.trim() : 'unknown';
}

export function getCorrelationId(req: Request): string | undefined {
  const requestId = req.headers['x-request-id'];
  return typeof requestId === 'string' && requestId.trim() ? requestId.trim() : undefined;
}

export function toAuthUserDTO(user: UserDocument): AuthUserDTO {
  return {
    id: user._id.toString(),
    username: user.username,
    email: user.email,
    fullName: user.fullName,
    ...(user.phone ? { phone: user.phone } : {}),
    role: user.role,
    status: user.status,
    emailVerified: user.emailVerified,
    createdAt: user.createdAt.toISOString(),
  };
}

export function setRefreshCookie(res: Response, rawToken: string, maxAgeMs: number): void {
  res.cookie(REFRESH_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: Boolean(env.COOKIE_SECURE) || env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: maxAgeMs,
  });
}

export function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: Boolean(env.COOKIE_SECURE) || env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  });
}

function signAccessToken(user: UserDocument, sessionId: string): { accessToken: string; expiresIn: number } {
  const expiresIn = parseDurationToSeconds(env.JWT_ACCESS_EXPIRES_IN, 900);
  const accessToken = jwt.sign(
    {
      userId: user._id.toString(),
      role: user.role,
      sessionId,
      email: user.email,
    },
    env.JWT_ACCESS_SECRET,
    { expiresIn },
  );
  return { accessToken, expiresIn };
}

async function createSessionAndTokens(
  user: UserDocument,
  req: Request,
  res: Response,
): Promise<AuthTokenResponse> {
  const refreshTtlSeconds = parseDurationToSeconds(env.JWT_REFRESH_EXPIRES_IN, 604800);
  const refreshTtlMs = refreshTtlSeconds * 1000;
  const expiresAt = new Date(Date.now() + refreshTtlMs);
  const familyId = `fam_${uuidv4().replace(/-/g, '')}`;
  const ipHash = sha256(getClientIp(req));
  const userAgent = getUserAgent(req);

  const session = await SessionModel.create({
    userId: user._id,
    familyId,
    userAgent,
    ipHash,
    expiresAt,
  });

  const rawRefreshToken = crypto.randomBytes(48).toString('hex');
  await RefreshTokenModel.create({
    userId: user._id,
    sessionId: session._id,
    familyId,
    tokenHash: sha256(rawRefreshToken),
    expiresAt,
  });

  setRefreshCookie(res, rawRefreshToken, refreshTtlMs);
  const { accessToken, expiresIn } = signAccessToken(user, session._id.toString());

  return {
    accessToken,
    tokenType: 'Bearer',
    expiresIn,
    user: toAuthUserDTO(user),
  };
}

async function emitSecurityEvent(params: {
  userId?: UserDocument['_id'];
  email?: string;
  eventType: string;
  req: Request;
  success: boolean;
  detail: string;
}): Promise<void> {
  try {
    await LoginSecurityEventModel.create({
      userId: params.userId,
      email: params.email,
      eventType: params.eventType,
      ipAddress: getClientIp(params.req),
      userAgent: getUserAgent(params.req),
      success: params.success,
      detail: params.detail,
    });
  } catch (err) {
    logger.warn({ err, eventType: params.eventType }, 'Failed to emit login security event');
  }
}

async function createRoleProfileSkeleton(
  user: UserDocument,
  role: 'PATIENT' | 'INDEPENDENT_NURSE' | 'AGENCY_OWNER',
  phone?: string,
): Promise<void> {
  const shortId = user._id.toString().slice(-8).toUpperCase();

  if (role === 'PATIENT') {
    await PatientProfileModel.create({
      userId: user._id,
      city: 'Not specified',
      state: 'Not specified',
      addressLine: 'Not specified',
      postalCode: '000000',
      emergencyContactName: user.fullName,
      emergencyContactPhone: phone ?? '0000000000',
      allergies: [],
      familyMembers: [],
    });
    return;
  }

  if (role === 'INDEPENDENT_NURSE') {
    await NurseProfileModel.create({
      userId: user._id,
      isIndependent: true,
      registrationNumber: `PENDING-${shortId}`,
      councilName: 'Pending Council Verification',
      verificationStatus: 'NOT_SUBMITTED',
      specialties: [],
      languages: [],
      yearsExperience: 0,
      city: 'Not specified',
      state: 'Not specified',
      serviceRadiusKm: 15,
      bio: '',
      hourlyRateInr: 0,
      visitRateInr: 0,
      enabledServiceIds: [],
      availabilitySlots: [],
    });
    return;
  }

  await AgencyModel.create({
    ownerUserId: user._id,
    name: `${user.fullName} Care Agency`,
    registrationNumber: `PENDING-${shortId}`,
    verificationStatus: 'NOT_SUBMITTED',
    city: 'Not specified',
    state: 'Not specified',
    address: 'Not specified',
    contactPhone: phone ?? '0000000000',
    contactEmail: user.email,
    specialties: [],
    enabledServiceIds: [],
    staffUserIds: [],
    startingRateInr: 0,
  });
}

export interface RegisterInput {
  username: string;
  email: string;
  password: string;
  fullName: string;
  phone?: string;
  role: 'PATIENT' | 'INDEPENDENT_NURSE' | 'AGENCY_OWNER';
}

export async function registerUser(
  input: RegisterInput,
  req: Request,
  res: Response,
): Promise<AuthTokenResponse> {
  const existing = await UserModel.findOne({
    $or: [{ email: input.email }, { username: input.username }],
  }).lean();

  if (existing) {
    throw conflictError('RESOURCE_CONFLICT', 'An account with this email or username already exists.');
  }

  const passwordHash = await bcrypt.hash(input.password, 12);

  const user = await UserModel.create({
    username: input.username,
    email: input.email,
    fullName: input.fullName,
    phone: input.phone,
    passwordHash,
    role: input.role,
    status: 'ACTIVE',
    emailVerified: false,
    failedLoginAttempts: 0,
  });

  await createRoleProfileSkeleton(user, input.role, input.phone);
  const authResponse = await createSessionAndTokens(user, req, res);
  await sendVerificationEmail(user);

  await emitSecurityEvent({
    userId: user._id,
    email: user.email,
    eventType: 'REGISTER_SUCCESS',
    req,
    success: true,
    detail: `User registered with role ${input.role}`,
  });

  await recordAuditEvent({
    actorId: user._id.toString(),
    actorRole: user.role,
    action: 'AUTH_REGISTER',
    resourceType: 'User',
    resourceId: user._id.toString(),
    correlationId: getCorrelationId(req),
    metadata: { role: user.role },
  });

  return authResponse;
}

export interface LoginInput {
  identifier: string;
  password: string;
}

export async function loginUser(
  input: LoginInput,
  req: Request,
  res: Response,
): Promise<AuthTokenResponse> {
  const normalizedIdentifier = input.identifier.trim().toLowerCase();

  const throttleIp = getClientIp(req);
  await assertLoginAllowed(throttleIp, normalizedIdentifier);

  const user = await UserModel.findOne({
    $or: [{ email: normalizedIdentifier }, { username: normalizedIdentifier }],
  });

  if (!user) {
    await recordLoginFailure(throttleIp, normalizedIdentifier);
    await emitSecurityEvent({
      email: normalizedIdentifier,
      eventType: 'LOGIN_FAILURE',
      req,
      success: false,
      detail: 'Account not found for identifier',
    });
    throw unauthorizedError('AUTH_INVALID_CREDENTIALS', 'Invalid email/username or password.');
  }

  if (user.status === 'SUSPENDED') {
    await emitSecurityEvent({
      userId: user._id,
      email: user.email,
      eventType: 'LOGIN_BLOCKED_SUSPENDED',
      req,
      success: false,
      detail: 'Login attempt on suspended account',
    });
    throw forbiddenError('AUTH_ACCOUNT_SUSPENDED', 'Your account is suspended. Please contact support.');
  }

  if (user.status === 'DEACTIVATED') {
    await emitSecurityEvent({
      userId: user._id,
      email: user.email,
      eventType: 'LOGIN_BLOCKED_DEACTIVATED',
      req,
      success: false,
      detail: 'Login attempt on deactivated account',
    });
    throw forbiddenError('AUTH_ACCOUNT_DEACTIVATED', 'Your account has been deactivated.');
  }

  const passwordValid = await bcrypt.compare(input.password, user.passwordHash);
  if (!passwordValid) {
    await recordLoginFailure(throttleIp, normalizedIdentifier);
    user.failedLoginAttempts += 1;
    await user.save();

    await emitSecurityEvent({
      userId: user._id,
      email: user.email,
      eventType: 'LOGIN_FAILURE',
      req,
      success: false,
      detail: 'Invalid password',
    });
    throw unauthorizedError('AUTH_INVALID_CREDENTIALS', 'Invalid email/username or password.');
  }

  await clearLoginFailures(throttleIp, normalizedIdentifier);

  if (user.failedLoginAttempts > 0 || user.lockedUntil) {
    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    await user.save();
  }

  const authResponse = await createSessionAndTokens(user, req, res);

  await emitSecurityEvent({
    userId: user._id,
    email: user.email,
    eventType: 'LOGIN_SUCCESS',
    req,
    success: true,
    detail: 'User authenticated with password',
  });

  await recordAuditEvent({
    actorId: user._id.toString(),
    actorRole: user.role,
    action: 'AUTH_LOGIN',
    resourceType: 'Session',
    resourceId: user._id.toString(),
    correlationId: getCorrelationId(req),
  });

  return authResponse;
}

export async function refreshAuthSession(
  rawToken: string | undefined,
  req: Request,
  res: Response,
): Promise<AuthTokenResponse> {
  if (!rawToken || !rawToken.trim()) {
    throw unauthorizedError('AUTH_REFRESH_TOKEN_MISSING', 'Refresh token is required.');
  }

  const tokenHash = sha256(rawToken.trim());
  const existingToken = await RefreshTokenModel.findOne({ tokenHash });

  if (!existingToken) {
    throw unauthorizedError('AUTH_REFRESH_TOKEN_INVALID', 'Refresh token is invalid.');
  }

  if (existingToken.revokedAt) {
    const now = new Date();
    await Promise.all([
      RefreshTokenModel.updateMany(
        { familyId: existingToken.familyId, revokedAt: null },
        { $set: { revokedAt: now } },
      ),
      SessionModel.updateMany(
        { familyId: existingToken.familyId, revokedAt: null },
        { $set: { revokedAt: now } },
      ),
    ]);

    await emitSecurityEvent({
      userId: existingToken.userId,
      eventType: 'REFRESH_REUSE_DETECTED',
      req,
      success: false,
      detail: `Refresh token reuse detected for family ${existingToken.familyId}`,
    });

    clearRefreshCookie(res);
    throw unauthorizedError(
      'AUTH_REFRESH_REUSE_DETECTED',
      'Refresh token reuse detected. All sessions in this family have been revoked.',
    );
  }

  if (existingToken.expiresAt <= new Date()) {
    throw unauthorizedError('AUTH_REFRESH_TOKEN_EXPIRED', 'Refresh token has expired.');
  }

  const session = await SessionModel.findById(existingToken.sessionId);
  if (!session || session.revokedAt || session.expiresAt <= new Date()) {
    throw unauthorizedError('AUTH_SESSION_REVOKED', 'Session has been revoked or expired.');
  }

  const user = await UserModel.findById(existingToken.userId);
  if (!user || user.status === 'SUSPENDED' || user.status === 'DEACTIVATED') {
    throw unauthorizedError('AUTH_ACCOUNT_INACTIVE', 'User account is not active.');
  }

  const refreshTtlSeconds = parseDurationToSeconds(env.JWT_REFRESH_EXPIRES_IN, 604800);
  const refreshTtlMs = refreshTtlSeconds * 1000;
  const newExpiresAt = new Date(Date.now() + refreshTtlMs);
  const newRawToken = crypto.randomBytes(48).toString('hex');
  const newTokenHash = sha256(newRawToken);

  existingToken.revokedAt = new Date();
  existingToken.replacedByTokenHash = newTokenHash;
  await existingToken.save();

  await RefreshTokenModel.create({
    userId: user._id,
    sessionId: session._id,
    familyId: existingToken.familyId,
    tokenHash: newTokenHash,
    expiresAt: newExpiresAt,
  });

  session.expiresAt = newExpiresAt;
  await session.save();

  setRefreshCookie(res, newRawToken, refreshTtlMs);
  const { accessToken, expiresIn } = signAccessToken(user, session._id.toString());

  return {
    accessToken,
    tokenType: 'Bearer',
    expiresIn,
    user: toAuthUserDTO(user),
  };
}

export async function logoutCurrentSession(
  userId: string,
  sessionId: string,
  role: UserRole,
  req: Request,
  res: Response,
): Promise<void> {
  const now = new Date();
  await Promise.all([
    SessionModel.updateOne({ _id: sessionId, userId, revokedAt: null }, { $set: { revokedAt: now } }),
    RefreshTokenModel.updateMany({ sessionId, userId, revokedAt: null }, { $set: { revokedAt: now } }),
  ]);

  clearRefreshCookie(res);

  await recordAuditEvent({
    actorId: userId,
    actorRole: role,
    action: 'AUTH_LOGOUT',
    resourceType: 'Session',
    resourceId: sessionId,
    correlationId: getCorrelationId(req),
  });
}

export async function logoutAllSessions(
  userId: string,
  role: UserRole,
  req: Request,
  res: Response,
): Promise<number> {
  const now = new Date();
  const [sessionResult] = await Promise.all([
    SessionModel.updateMany({ userId, revokedAt: null }, { $set: { revokedAt: now } }),
    RefreshTokenModel.updateMany({ userId, revokedAt: null }, { $set: { revokedAt: now } }),
  ]);

  clearRefreshCookie(res);

  await recordAuditEvent({
    actorId: userId,
    actorRole: role,
    action: 'AUTH_LOGOUT_ALL',
    resourceType: 'Session',
    resourceId: userId,
    correlationId: getCorrelationId(req),
    metadata: { revokedCount: sessionResult.modifiedCount },
  });

  return sessionResult.modifiedCount;
}

export async function listActiveSessions(userId: string, currentSessionId: string) {
  const sessions = await SessionModel.find({
    userId,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  })
    .sort({ createdAt: -1 })
    .lean();

  return sessions.map((session) => ({
    id: session._id.toString(),
    userAgent: session.userAgent,
    ipHash: session.ipHash,
    isCurrent: session._id.toString() === currentSessionId,
    expiresAt: session.expiresAt.toISOString(),
    createdAt: session.createdAt.toISOString(),
  }));
}

export async function revokeUserSessions(
  userId: string,
  currentSessionId: string,
  targetSessionId: string | undefined,
  res: Response,
): Promise<number> {
  const now = new Date();

  if (targetSessionId) {
    const [sessionResult] = await Promise.all([
      SessionModel.updateOne(
        { _id: targetSessionId, userId, revokedAt: null },
        { $set: { revokedAt: now } },
      ),
      RefreshTokenModel.updateMany(
        { sessionId: targetSessionId, userId, revokedAt: null },
        { $set: { revokedAt: now } },
      ),
    ]);

    if (targetSessionId === currentSessionId) {
      clearRefreshCookie(res);
    }
    return sessionResult.modifiedCount;
  }

  const [sessionResult] = await Promise.all([
    SessionModel.updateMany({ userId, revokedAt: null }, { $set: { revokedAt: now } }),
    RefreshTokenModel.updateMany({ userId, revokedAt: null }, { $set: { revokedAt: now } }),
  ]);

  clearRefreshCookie(res);
  return sessionResult.modifiedCount;
}

async function storeOidcState(state: string, payload: OidcStatePayload): Promise<void> {
  const ttlSeconds = 600;
  try {
    const redis = getRedisClient();
    await redis.set(`oauth:state:${state}`, JSON.stringify(payload), 'EX', ttlSeconds);
    return;
  } catch {
    // Fallback to in-memory store when Redis is unavailable
  }
  inMemoryOidcStore.set(state, {
    payload,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
}

async function consumeOidcState(state: string): Promise<OidcStatePayload | null> {
  try {
    const redis = getRedisClient();
    const key = `oauth:state:${state}`;
    const raw = await redis.get(key);
    if (raw) {
      await redis.del(key);
      return JSON.parse(raw) as OidcStatePayload;
    }
  } catch {
    // Fallback to in-memory store when Redis is unavailable
  }

  const entry = inMemoryOidcStore.get(state);
  if (!entry) {
    return null;
  }
  inMemoryOidcStore.delete(state);
  if (entry.expiresAt <= Date.now()) {
    return null;
  }
  return entry.payload;
}

export async function createOidcAuthorizePayload(
  provider: string,
  redirectUri?: string,
  role?: string,
): Promise<{
  provider: OAuthProvider;
  mode: 'live' | 'placeholder';
  authorizationUrl: string;
  state: string;
  nonce: string;
  codeChallengeMethod: 'S256';
  message: string;
}> {
  if (!OAUTH_PROVIDERS.includes(provider as OAuthProvider)) {
    throw validationError([
      {
        field: 'provider',
        location: 'path',
        code: 'VALIDATION_ERROR',
        message: `Unsupported OAuth provider '${provider}'. Supported: ${OAUTH_PROVIDERS.join(', ')}.`,
      },
    ]);
  }

  const typedProvider = provider as OAuthProvider;
  const liveGoogle = typedProvider === 'google' && isGoogleOAuthConfigured();
  const state = crypto.randomBytes(24).toString('base64url');
  const nonce = crypto.randomBytes(24).toString('base64url');
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');

  const allowedRoles: OAuthRegisterRole[] = ['PATIENT', 'INDEPENDENT_NURSE', 'AGENCY_OWNER'];
  const normalizedRole: OAuthRegisterRole = allowedRoles.includes(role as OAuthRegisterRole)
    ? (role as OAuthRegisterRole)
    : 'PATIENT';

  const resolvedRedirectUri =
    (liveGoogle ? env.GOOGLE_REDIRECT_URI?.trim() : undefined) ||
    redirectUri?.trim() ||
    `${env.FRONTEND_URL}/api/v1/auth/oauth/${typedProvider}/callback`;

  await storeOidcState(state, {
    provider: typedProvider,
    nonce,
    codeVerifier,
    redirectUri: resolvedRedirectUri,
    role: normalizedRole,
    createdAt: Date.now(),
  });

  const providerAuthEndpoints: Record<OAuthProvider, string> = {
    google: 'https://accounts.google.com/o/oauth2/v2/auth',
    apple: 'https://appleid.apple.com/auth/authorize',
    oidc: `${env.FRONTEND_URL}/oidc/authorize`,
  };

  const url = new URL(providerAuthEndpoints[typedProvider]);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'openid email profile');
  url.searchParams.set('redirect_uri', resolvedRedirectUri);
  url.searchParams.set('state', state);
  url.searchParams.set('nonce', nonce);
  url.searchParams.set('code_challenge', codeChallenge);
  url.searchParams.set('code_challenge_method', 'S256');
  if (liveGoogle && env.GOOGLE_CLIENT_ID) {
    url.searchParams.set('client_id', env.GOOGLE_CLIENT_ID);
    url.searchParams.set('access_type', 'offline');
    url.searchParams.set('prompt', 'select_account');
  }

  return {
    provider: typedProvider,
    mode: liveGoogle ? 'live' : 'placeholder',
    authorizationUrl: url.toString(),
    state,
    nonce,
    codeChallengeMethod: 'S256',
    message: liveGoogle
      ? 'Google OAuth authorization URL generated.'
      : `OIDC authorization URL generated for ${typedProvider} in test/demo placeholder mode.`,
  };
}

async function storeOAuthHandoff(handoff: string, auth: AuthTokenResponse): Promise<void> {
  const ttlSeconds = 60;
  try {
    const redis = getRedisClient();
    if (redis.status === 'ready') {
      await redis.set(`cb:oauth_handoff:${handoff}`, JSON.stringify(auth), 'EX', ttlSeconds);
      return;
    }
  } catch {
    // fallback
  }
  inMemoryOAuthHandoffStore.set(handoff, {
    auth,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
}

export async function exchangeOAuthHandoff(handoff: string): Promise<AuthTokenResponse> {
  const key = `cb:oauth_handoff:${handoff.trim()}`;
  try {
    const redis = getRedisClient();
    if (redis.status === 'ready') {
      const raw = await redis.get(key);
      if (raw) {
        await redis.del(key);
        return JSON.parse(raw) as AuthTokenResponse;
      }
    }
  } catch {
    // fallback
  }

  const entry = inMemoryOAuthHandoffStore.get(handoff.trim());
  inMemoryOAuthHandoffStore.delete(handoff.trim());
  if (!entry || entry.expiresAt <= Date.now()) {
    throw unauthorizedError('AUTH_OAUTH_STATE_INVALID', 'OAuth handoff code is invalid or expired.');
  }
  return entry.auth;
}

export async function verifyOidcCallback(
  provider: string,
  state: string | undefined,
  code: string | undefined,
  req?: Request,
  res?: Response,
): Promise<
  | { mode: 'redirect'; redirectTo: string }
  | {
      provider: OAuthProvider;
      mode: 'placeholder';
      status: string;
      state: string;
      code: string | null;
      redirectUri: string;
      message: string;
    }
> {
  if (!OAUTH_PROVIDERS.includes(provider as OAuthProvider)) {
    throw validationError([
      {
        field: 'provider',
        location: 'path',
        code: 'VALIDATION_ERROR',
        message: `Unsupported OAuth provider '${provider}'.`,
      },
    ]);
  }

  if (!state || !state.trim()) {
    throw validationError([
      {
        field: 'state',
        location: 'query',
        code: 'VALIDATION_ERROR',
        message: 'OAuth state parameter is required.',
      },
    ]);
  }

  const stored = await consumeOidcState(state.trim());
  if (!stored || stored.provider !== provider) {
    throw unauthorizedError('AUTH_OAUTH_STATE_INVALID', 'OAuth state is invalid or expired.');
  }

  if (provider === 'google' && isGoogleOAuthConfigured() && code && req && res) {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: code.trim(),
        client_id: env.GOOGLE_CLIENT_ID!,
        client_secret: env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: stored.redirectUri,
        grant_type: 'authorization_code',
        code_verifier: stored.codeVerifier,
      }),
    });

    if (!tokenRes.ok) {
      throw unauthorizedError('AUTH_TOKEN_INVALID', 'Failed to exchange Google authorization code.');
    }

    const tokenJson = (await tokenRes.json()) as { id_token?: string };
    if (!tokenJson.id_token) {
      throw unauthorizedError('AUTH_TOKEN_INVALID', 'Google response did not include an ID token.');
    }

    const verifyRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(tokenJson.id_token)}`,
    );
    if (!verifyRes.ok) {
      throw unauthorizedError('AUTH_TOKEN_INVALID', 'Google ID token verification failed.');
    }

    const claims = (await verifyRes.json()) as {
      aud?: string;
      iss?: string;
      sub?: string;
      email?: string;
      email_verified?: string | boolean;
      name?: string;
      nonce?: string;
    };

    const emailVerified = claims.email_verified === true || claims.email_verified === 'true';
    if (
      claims.aud !== env.GOOGLE_CLIENT_ID ||
      !claims.sub ||
      !claims.email ||
      !emailVerified ||
      (claims.nonce && claims.nonce !== stored.nonce)
    ) {
      throw unauthorizedError('AUTH_TOKEN_INVALID', 'Google ID token claims did not match.');
    }

    const email = claims.email.trim().toLowerCase();
    const providerSubjectId = claims.sub;

    let extIdentity = await ExternalIdentityModel.findOne({
      provider: 'google',
      providerSubjectId,
    });

    let user: UserDocument | null = null;
    if (extIdentity) {
      user = await UserModel.findById(extIdentity.userId);
    }

    if (!user) {
      user = await UserModel.findOne({ email });
      if (!user) {
        const baseUsername = email
          .split('@')[0]
          .replace(/[^a-zA-Z0-9_.-]/g, '')
          .slice(0, 24);
        const uniqueSuffix = crypto.randomBytes(3).toString('hex');
        const username = `${baseUsername || 'user'}_${uniqueSuffix}`.toLowerCase();
        const randomPasswordHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 12);

        user = await UserModel.create({
          username,
          email,
          fullName: claims.name?.trim() || email.split('@')[0],
          passwordHash: randomPasswordHash,
          role: stored.role,
          status: 'ACTIVE',
          emailVerified: true,
          failedLoginAttempts: 0,
        });

        await createRoleProfileSkeleton(user, stored.role);
      } else if (!user.emailVerified) {
        user.emailVerified = true;
        await user.save();
      }

      if (!extIdentity) {
        extIdentity = await ExternalIdentityModel.create({
          userId: user._id,
          provider: 'google',
          providerSubjectId,
          emailAtProvider: email,
        });
      }
    }

    if (user.status === 'SUSPENDED') {
      throw forbiddenError('AUTH_ACCOUNT_SUSPENDED', 'Your account is suspended. Please contact support.');
    }
    if (user.status === 'DEACTIVATED') {
      throw forbiddenError('AUTH_ACCOUNT_DEACTIVATED', 'Your account has been deactivated.');
    }

    const authResponse = await createSessionAndTokens(user, req, res);

    await emitSecurityEvent({
      userId: user._id,
      email: user.email,
      eventType: 'OAUTH_LOGIN_SUCCESS',
      req,
      success: true,
      detail: 'User authenticated via Google OAuth',
    });

    await recordAuditEvent({
      actorId: user._id.toString(),
      actorRole: user.role,
      action: 'AUTH_OAUTH_LOGIN',
      resourceType: 'Session',
      resourceId: user._id.toString(),
      correlationId: getCorrelationId(req),
      metadata: { provider: 'google' },
    });

    const handoff = crypto.randomBytes(24).toString('base64url');
    await storeOAuthHandoff(handoff, authResponse);

    return {
      mode: 'redirect',
      redirectTo: `${env.FRONTEND_URL}/oauth/callback?handoff=${encodeURIComponent(handoff)}`,
    };
  }

  return {
    provider: provider as OAuthProvider,
    mode: 'placeholder',
    status: 'OIDC_CALLBACK_VERIFIED',
    state: state.trim(),
    code: code?.trim() || null,
    redirectUri: stored.redirectUri,
    message: `OIDC callback verified for ${provider} in test/demo placeholder mode.`,
  };
}

export async function getCurrentUserProfile(userId: string): Promise<AuthUserDTO> {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw notFoundError('User account not found.');
  }
  return toAuthUserDTO(user);
}

export async function updateCurrentUserProfile(
  userId: string,
  updates: { fullName?: string; phone?: string },
  req: Request,
): Promise<AuthUserDTO> {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw notFoundError('User account not found.');
  }

  if (updates.fullName !== undefined) {
    user.fullName = updates.fullName;
  }
  if (updates.phone !== undefined) {
    user.phone = updates.phone;
  }
  await user.save();

  await recordAuditEvent({
    actorId: user._id.toString(),
    actorRole: user.role,
    action: 'USER_PROFILE_UPDATED',
    resourceType: 'User',
    resourceId: user._id.toString(),
    correlationId: getCorrelationId(req),
    metadata: {
      updatedFields: Object.keys(updates).filter(
        (key) => updates[key as keyof typeof updates] !== undefined,
      ),
    },
  });

  return toAuthUserDTO(user);
}

const inMemoryEmailVerifyStore = new Map<
  string,
  { codeHash: string; tokenHash: string; expiresAt: number }
>();

export async function sendVerificationEmail(user: UserDocument): Promise<void> {
  const code = String(crypto.randomInt(100000, 999999));
  const rawToken = crypto.randomBytes(24).toString('hex');
  const record = {
    codeHash: sha256(code),
    tokenHash: sha256(rawToken),
    expiresAt: Date.now() + 24 * 60 * 60 * 1000,
  };

  const key = `cb:email_verify:${user.email.toLowerCase()}`;
  await resetCodeGuesses(key);
  try {
    const redis = getRedisClient();
    if (redis.status === 'ready') {
      await redis.set(key, JSON.stringify(record), 'EX', 86400);
    } else {
      inMemoryEmailVerifyStore.set(key, record);
    }
  } catch {
    inMemoryEmailVerifyStore.set(key, record);
  }

  const verifyUrl = `${env.FRONTEND_URL}/verify-email?email=${encodeURIComponent(user.email)}&token=${rawToken}`;
  await sendMail({
    to: user.email,
    subject: 'Verify your CareBridge account',
    text: `Welcome to CareBridge!\n\nYour verification code is: ${code}\nOr verify using this link: ${verifyUrl}`,
    html: `<div style="font-family:Inter,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
      <h2 style="color:#0E8492;margin-top:0;">Verify your CareBridge email</h2>
      <p>Hi ${escapeHtml(user.fullName)},</p>
      <p>Use the 6-digit verification code below to confirm your email address:</p>
      <p style="font-size:28px;font-weight:700;letter-spacing:4px;color:#0F172A;background:#F8FAFC;padding:12px 16px;border-radius:8px;display:inline-block;">${code}</p>
      <p>Or click the button below:</p>
      <p><a href="${verifyUrl}" style="background:#0E8492;color:#FFFFFF;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600;display:inline-block;">Verify Email</a></p>
      <p style="color:#64748B;font-size:12px;">This code expires in 24 hours.</p>
    </div>`,
  });
}

export async function verifyUserEmail(
  input: { email: string; code?: string; token?: string },
  req: Request,
): Promise<AuthUserDTO> {
  const email = input.email.trim().toLowerCase();
  const key = `cb:email_verify:${email}`;
  let record: { codeHash: string; tokenHash: string; expiresAt: number } | null = null;

  try {
    const redis = getRedisClient();
    if (redis.status === 'ready') {
      const raw = await redis.get(key);
      if (raw) {
        record = JSON.parse(raw) as { codeHash: string; tokenHash: string; expiresAt: number };
      }
    }
  } catch {
    // fallback below
  }

  if (!record) {
    record = inMemoryEmailVerifyStore.get(key) ?? null;
  }

  if (!record || record.expiresAt < Date.now()) {
    throw unauthorizedError('AUTH_VERIFICATION_EXPIRED', 'Verification code or token is invalid or expired.');
  }

  if (input.code && !(await allowCodeGuess(key, 86400))) {
    throw unauthorizedError('AUTH_VERIFICATION_EXPIRED', 'Too many wrong codes. Request a new verification code.');
  }

  const codeMatches = input.code ? sha256(input.code.trim()) === record.codeHash : false;
  const tokenMatches = input.token ? sha256(input.token.trim()) === record.tokenHash : false;

  if (!codeMatches && !tokenMatches) {
    throw unauthorizedError('AUTH_VERIFICATION_INVALID', 'Invalid verification code or token.');
  }

  const user = await UserModel.findOne({ email });
  if (!user) {
    throw notFoundError('User account not found.');
  }

  user.emailVerified = true;
  await user.save();

  try {
    const redis = getRedisClient();
    if (redis.status === 'ready') {
      await redis.del(key);
    }
  } catch {
    // ignore
  }
  inMemoryEmailVerifyStore.delete(key);

  await emitSecurityEvent({
    userId: user._id,
    email: user.email,
    eventType: 'EMAIL_VERIFIED',
    req,
    success: true,
    detail: 'User verified email address',
  });

  await recordAuditEvent({
    actorId: user._id.toString(),
    actorRole: user.role,
    action: 'AUTH_EMAIL_VERIFIED',
    resourceType: 'User',
    resourceId: user._id.toString(),
    correlationId: getCorrelationId(req),
  });

  return toAuthUserDTO(user);
}

export async function resendVerificationEmail(userId: string): Promise<{ sent: boolean }> {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw notFoundError('User account not found.');
  }
  if (user.emailVerified) {
    return { sent: false };
  }
  await sendVerificationEmail(user);
  return { sent: true };
}

const inMemoryPasswordResetStore = new Map<
  string,
  { codeHash: string; tokenHash: string; expiresAt: number }
>();

export async function requestPasswordReset(emailRaw: string, req: Request): Promise<{ ok: true; message: string }> {
  const email = emailRaw.trim().toLowerCase();
  const user = await UserModel.findOne({ email });

  const reply = {
    ok: true as const,
    message: 'If an account exists for this email, a password reset code has been sent.',
  };

  if (user && user.status !== 'DEACTIVATED') {
    const code = String(crypto.randomInt(100000, 999999));
    const rawToken = crypto.randomBytes(24).toString('hex');
    const record = {
      codeHash: sha256(code),
      tokenHash: sha256(rawToken),
      expiresAt: Date.now() + 15 * 60 * 1000,
    };

    const key = `cb:pwd_reset:${email}`;
    // Over the limit: keep the last code valid and give the same generic reply.
    if (!(await allowNewCode(key))) return reply;
    await resetCodeGuesses(key);
    try {
      const redis = getRedisClient();
      if (redis.status === 'ready') {
        await redis.set(key, JSON.stringify(record), 'EX', 900);
      } else {
        inMemoryPasswordResetStore.set(key, record);
      }
    } catch {
      inMemoryPasswordResetStore.set(key, record);
    }

    const resetUrl = `${env.FRONTEND_URL}/reset-password?email=${encodeURIComponent(user.email)}&token=${rawToken}`;
    await sendMail({
      to: user.email,
      subject: 'Reset your CareBridge password',
      text: `We received a request to reset your CareBridge password.\n\nReset code: ${code}\nOr reset using this link: ${resetUrl}\n\nThis code expires in 15 minutes.`,
      html: `<div style="font-family:Inter,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
        <h2 style="color:#1E3C66;margin-top:0;">Reset your CareBridge password</h2>
        <p>Hi ${escapeHtml(user.fullName)},</p>
        <p>Use the 6-digit reset code below to set a new password:</p>
        <p style="font-size:28px;font-weight:700;letter-spacing:4px;color:#0F172A;background:#F8FAFC;padding:12px 16px;border-radius:8px;display:inline-block;">${code}</p>
        <p>Or click the button below:</p>
        <p><a href="${resetUrl}" style="background:#0E8492;color:#FFFFFF;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600;display:inline-block;">Reset Password</a></p>
        <p style="color:#64748B;font-size:12px;">This code expires in 15 minutes. If you didn't request this, you can safely ignore this email.</p>
      </div>`,
    });

    await emitSecurityEvent({
      userId: user._id,
      email: user.email,
      eventType: 'PASSWORD_RESET_REQUESTED',
      req,
      success: true,
      detail: 'Password reset email dispatched',
    });
  }

  return reply;
}

export async function resetPassword(
  input: { email: string; code?: string; token?: string; newPassword: string },
  req: Request,
): Promise<{ ok: true }> {
  const email = input.email.trim().toLowerCase();
  const key = `cb:pwd_reset:${email}`;
  let record: { codeHash: string; tokenHash: string; expiresAt: number } | null = null;

  try {
    const redis = getRedisClient();
    if (redis.status === 'ready') {
      const raw = await redis.get(key);
      if (raw) {
        record = JSON.parse(raw) as { codeHash: string; tokenHash: string; expiresAt: number };
      }
    }
  } catch {
    // fallback below
  }

  if (!record) {
    record = inMemoryPasswordResetStore.get(key) ?? null;
  }

  if (!record || record.expiresAt < Date.now()) {
    throw unauthorizedError('AUTH_RESET_EXPIRED', 'Password reset code or token is invalid or expired.');
  }

  if (input.code && !(await allowCodeGuess(key, 900))) {
    throw unauthorizedError('AUTH_RESET_EXPIRED', 'Too many wrong codes. Request a new code.');
  }

  const codeMatches = input.code ? sha256(input.code.trim()) === record.codeHash : false;
  const tokenMatches = input.token ? sha256(input.token.trim()) === record.tokenHash : false;

  if (!codeMatches && !tokenMatches) {
    throw unauthorizedError('AUTH_RESET_INVALID', 'Invalid password reset code or token.');
  }

  const user = await UserModel.findOne({ email });
  if (!user) {
    throw notFoundError('User account not found.');
  }

  user.passwordHash = await bcrypt.hash(input.newPassword, 12);
  user.failedLoginAttempts = 0;
  user.lockedUntil = null;
  await user.save();

  const now = new Date();
  await Promise.all([
    SessionModel.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: now } }),
    RefreshTokenModel.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: now } }),
  ]);

  try {
    const redis = getRedisClient();
    if (redis.status === 'ready') {
      await redis.del(key);
    }
  } catch {
    // ignore
  }
  inMemoryPasswordResetStore.delete(key);

  await emitSecurityEvent({
    userId: user._id,
    email: user.email,
    eventType: 'PASSWORD_RESET_COMPLETED',
    req,
    success: true,
    detail: 'Password reset completed and active sessions revoked',
  });

  await recordAuditEvent({
    actorId: user._id.toString(),
    actorRole: user.role,
    action: 'AUTH_PASSWORD_RESET',
    resourceType: 'User',
    resourceId: user._id.toString(),
    correlationId: getCorrelationId(req),
  });

  return { ok: true };
}
