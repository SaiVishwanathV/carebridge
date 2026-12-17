import { Router, type NextFunction, type Request, type Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import type { PaginationMeta } from '@carebridge/shared-types';
import { isMongoHealthy } from '../../config/database';
import { invalidatePlatformCache, isRedisHealthy } from '../../config/redis';
import { isRustFSHealthy } from '../../config/storage';
import {
  conflictError,
  notFoundError,
  validationError,
} from '../../common/errors';
import { requireAuth } from '../../common/middleware/auth';
import { ADMIN_ROLES, requireRole } from '../../common/middleware/rbac';
import { validateBody } from '../../common/middleware/validate';
import {
  ACCOUNT_STATUSES,
  AgencyModel,
  AuditEventModel,
  BOOKING_STATUSES,
  BookingModel,
  DocumentObjectModel,
  LoginSecurityEventModel,
  NurseProfileModel,
  RefreshTokenModel,
  SessionModel,
  USER_ROLES,
  UserModel,
  VERIFICATION_STATUSES,
} from '../../models';
import { recordAuditEvent } from '../audit/audit.service';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole(...ADMIN_ROLES));

const ACTIVE_BOOKING_STATUSES = ['REQUESTED', 'ACCEPTED', 'ASSIGNED', 'IN_PROGRESS'] as const;

const PII_KEYS = new Set([
  'email',
  'phone',
  'ipaddress',
  'ip',
  'address',
  'addresssummary',
  'password',
  'passwordhash',
  'token',
  'tokenhash',
  'fullname',
  'carerecipientname',
]);

function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>,
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    void fn(req, res, next).catch(next);
  };
}

function getCorrelationId(req: Request): string | undefined {
  const requestId = req.headers['x-request-id'];
  return typeof requestId === 'string' && requestId.trim() ? requestId.trim() : undefined;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function assertValidObjectId(id: string, fieldName: string): mongoose.Types.ObjectId {
  if (!mongoose.isValidObjectId(id)) {
    throw validationError([
      {
        field: fieldName,
        location: 'path',
        code: 'INVALID_OBJECT_ID',
        message: `Invalid ${fieldName} identifier.`,
      },
    ]);
  }
  return new mongoose.Types.ObjectId(id);
}

function buildPaginationMeta(page: number, limit: number, total: number): PaginationMeta {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    page,
    limit,
    total,
    totalPages,
    hasNext: page < totalPages,
    hasPrev: page > 1,
  };
}

function maskEmail(email?: string): string | undefined {
  if (!email) return undefined;
  const atIndex = email.indexOf('@');
  if (atIndex <= 1) return '***';
  return `${email.slice(0, 2)}***${email.slice(atIndex)}`;
}

function maskIpAddress(ip?: string): string | undefined {
  if (!ip) return undefined;
  if (ip.includes('.')) {
    const parts = ip.split('.');
    if (parts.length === 4) {
      return `${parts[0]}.${parts[1]}.x.x`;
    }
  }
  if (ip.includes(':')) {
    const parts = ip.split(':');
    return `${parts.slice(0, 2).join(':')}:****`;
  }
  return '***';
}

function redactPiiRecord(input: Record<string, unknown> | undefined): Record<string, unknown> {
  if (!input) return {};
  const redacted: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (PII_KEYS.has(key.toLowerCase())) {
      redacted[key] = '[REDACTED]';
    } else if (value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)) {
      redacted[key] = redactPiiRecord(value as Record<string, unknown>);
    } else {
      redacted[key] = value;
    }
  }
  return redacted;
}

const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const usersQuerySchema = paginationQuerySchema.extend({
  role: z.enum(USER_ROLES as [string, ...string[]]).optional(),
  status: z.enum(ACCOUNT_STATUSES as [string, ...string[]]).optional(),
  search: z.string().trim().max(120).optional(),
});

const updateUserStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED']),
  reason: z.string().trim().max(500).optional(),
});

const verificationListQuerySchema = paginationQuerySchema.extend({
  status: z
    .enum(['ALL', ...(VERIFICATION_STATUSES as [string, ...string[]])])
    .default('PENDING_REVIEW'),
});

const verificationDecisionSchema = z.object({
  decision: z.enum(['VERIFIED', 'REJECTED']),
  remarks: z.string().trim().max(1000).optional(),
});

const bookingsQuerySchema = paginationQuerySchema.extend({
  status: z.enum(['ALL', ...(BOOKING_STATUSES as [string, ...string[]])]).optional(),
});

const auditQuerySchema = paginationQuerySchema.extend({
  action: z.string().trim().max(120).optional(),
  actorRole: z.enum(USER_ROLES as [string, ...string[]]).optional(),
});

const logsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

const securityQuerySchema = paginationQuerySchema.extend({
  success: z.enum(['true', 'false']).optional(),
  eventType: z.string().trim().max(120).optional(),
});

/**
 * GET /dashboard - Admin KPI overview.
 */
adminRouter.get(
  '/dashboard',
  asyncHandler(async (_req: Request, res: Response) => {
    const startOfToday = new Date();
    startOfToday.setUTCHours(0, 0, 0, 0);
    const last24Hours = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [
      pendingNurseVerifications,
      pendingAgencyVerifications,
      activeBookings,
      auditEventsToday,
      securityAlerts,
    ] = await Promise.all([
      NurseProfileModel.countDocuments({ verificationStatus: 'PENDING_REVIEW' }),
      AgencyModel.countDocuments({ verificationStatus: 'PENDING_REVIEW' }),
      BookingModel.countDocuments({ status: { $in: [...ACTIVE_BOOKING_STATUSES] } }),
      AuditEventModel.countDocuments({ createdAt: { $gte: startOfToday } }),
      LoginSecurityEventModel.countDocuments({
        success: false,
        createdAt: { $gte: last24Hours },
      }),
    ]);

    res.status(200).json({
      pendingNurseVerifications,
      pendingAgencyVerifications,
      activeBookings,
      auditEventsToday,
      securityAlerts,
    });
  }),
);

/**
 * GET /users - Paginated user list without sensitive fields.
 */
adminRouter.get(
  '/users',
  asyncHandler(async (req: Request, res: Response) => {
    const query = usersQuerySchema.parse(req.query);
    const filter: Record<string, unknown> = {};

    if (query.role) {
      filter.role = query.role;
    }
    if (query.status) {
      filter.status = query.status;
    }
    if (query.search) {
      const pattern = new RegExp(escapeRegex(query.search), 'i');
      filter.$or = [{ fullName: pattern }, { email: pattern }, { username: pattern }];
    }

    const skip = (query.page - 1) * query.limit;
    const [users, total] = await Promise.all([
      UserModel.find(filter)
        .select('-passwordHash -__v')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(query.limit)
        .lean(),
      UserModel.countDocuments(filter),
    ]);

    const data = users.map((user) => ({
      id: String(user._id),
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      role: user.role,
      status: user.status,
      emailVerified: user.emailVerified,
      failedLoginAttempts: user.failedLoginAttempts,
      lockedUntil: user.lockedUntil ?? null,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    }));

    res.status(200).json({
      data,
      meta: buildPaginationMeta(query.page, query.limit, total),
    });
  }),
);

/**
 * PATCH /users/:userId/status - Activate or suspend a user account.
 */
adminRouter.patch(
  '/users/:userId/status',
  validateBody(updateUserStatusSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = String(req.params.userId ?? '');
    const objectId = assertValidObjectId(userId, 'userId');
    const body = req.body as z.infer<typeof updateUserStatusSchema>;

    if (req.auth && userId === req.auth.userId && body.status === 'SUSPENDED') {
      throw conflictError('RESOURCE_CONFLICT', 'Administrators cannot suspend their own account.');
    }

    const user = await UserModel.findById(objectId).select('-passwordHash -__v');
    if (!user) {
      throw notFoundError('User not found.');
    }

    const previousStatus = user.status;
    user.status = body.status;
    await user.save();
    // Search results are cached, so drop them for the change to show at once.
    await invalidatePlatformCache();

    if (body.status === 'SUSPENDED') {
      const now = new Date();
      await Promise.all([
        SessionModel.updateMany(
          { userId: user._id, revokedAt: null },
          { $set: { revokedAt: now } },
        ),
        RefreshTokenModel.updateMany(
          { userId: user._id, revokedAt: null },
          { $set: { revokedAt: now } },
        ),
      ]);
    }

    await recordAuditEvent({
      actorId: req.auth!.userId,
      actorRole: req.auth!.role,
      action: body.status === 'SUSPENDED' ? 'USER_SUSPENDED' : 'USER_ACTIVATED',
      resourceType: 'User',
      resourceId: String(user._id),
      correlationId: getCorrelationId(req),
      metadata: {
        previousStatus,
        newStatus: body.status,
        ...(body.reason ? { reason: body.reason } : {}),
      },
    });

    res.status(200).json({
      id: String(user._id),
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      role: user.role,
      status: user.status,
      emailVerified: user.emailVerified,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    });
  }),
);

/**
 * GET /verifications/nurses - List nurse profiles for verification review.
 */
adminRouter.get(
  '/verifications/nurses',
  asyncHandler(async (req: Request, res: Response) => {
    const query = verificationListQuerySchema.parse(req.query);
    const filter: Record<string, unknown> = {};
    if (query.status !== 'ALL') {
      filter.verificationStatus = query.status;
    }

    const skip = (query.page - 1) * query.limit;
    const [nurses, total] = await Promise.all([
      NurseProfileModel.find(filter)
        .select('-__v')
        .populate('userId', 'fullName email username status')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(query.limit)
        .lean(),
      NurseProfileModel.countDocuments(filter),
    ]);

    res.status(200).json({
      data: nurses,
      meta: buildPaginationMeta(query.page, query.limit, total),
    });
  }),
);

/**
 * POST /verifications/nurses/:nurseId/decision - Approve or reject nurse verification.
 */
adminRouter.post(
  '/verifications/nurses/:nurseId/decision',
  validateBody(verificationDecisionSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const nurseId = String(req.params.nurseId ?? '');
    const objectId = assertValidObjectId(nurseId, 'nurseId');
    const body = req.body as z.infer<typeof verificationDecisionSchema>;

    const nurse = await NurseProfileModel.findById(objectId).select('-__v');
    if (!nurse) {
      throw notFoundError('Nurse profile not found.');
    }

    const previousStatus = nurse.verificationStatus;
    nurse.verificationStatus = body.decision;
    if (body.remarks !== undefined) {
      nurse.verificationRemarks = body.remarks;
    }
    await nurse.save();
    await invalidatePlatformCache();

    await DocumentObjectModel.updateMany(
      { entityType: 'NURSE', entityId: nurse._id },
      {
        $set: {
          verificationStatus: body.decision,
          reviewedBy: new mongoose.Types.ObjectId(req.auth!.userId),
          reviewedAt: new Date(),
          ...(body.remarks !== undefined ? { remarks: body.remarks } : {}),
        },
      },
    );

    await recordAuditEvent({
      actorId: req.auth!.userId,
      actorRole: req.auth!.role,
      action:
        body.decision === 'VERIFIED'
          ? 'NURSE_VERIFICATION_APPROVED'
          : 'NURSE_VERIFICATION_REJECTED',
      resourceType: 'NurseProfile',
      resourceId: String(nurse._id),
      correlationId: getCorrelationId(req),
      metadata: {
        previousStatus,
        decision: body.decision,
        nurseUserId: String(nurse.userId),
        ...(body.remarks ? { remarks: body.remarks } : {}),
      },
    });

    res.status(200).json(nurse.toJSON());
  }),
);

/**
 * GET /verifications/agencies - List agencies for verification review.
 */
adminRouter.get(
  '/verifications/agencies',
  asyncHandler(async (req: Request, res: Response) => {
    const query = verificationListQuerySchema.parse(req.query);
    const filter: Record<string, unknown> = {};
    if (query.status !== 'ALL') {
      filter.verificationStatus = query.status;
    }

    const skip = (query.page - 1) * query.limit;
    const [agencies, total] = await Promise.all([
      AgencyModel.find(filter)
        .select('-__v')
        .populate('ownerUserId', 'fullName email username status')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(query.limit)
        .lean(),
      AgencyModel.countDocuments(filter),
    ]);

    res.status(200).json({
      data: agencies,
      meta: buildPaginationMeta(query.page, query.limit, total),
    });
  }),
);

/**
 * POST /verifications/agencies/:agencyId/decision - Approve or reject agency verification.
 */
adminRouter.post(
  '/verifications/agencies/:agencyId/decision',
  validateBody(verificationDecisionSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const agencyId = String(req.params.agencyId ?? '');
    const objectId = assertValidObjectId(agencyId, 'agencyId');
    const body = req.body as z.infer<typeof verificationDecisionSchema>;

    const agency = await AgencyModel.findById(objectId).select('-__v');
    if (!agency) {
      throw notFoundError('Agency not found.');
    }

    const previousStatus = agency.verificationStatus;
    agency.verificationStatus = body.decision;
    if (body.remarks !== undefined) {
      agency.verificationRemarks = body.remarks;
    }
    await agency.save();
    await invalidatePlatformCache();

    await DocumentObjectModel.updateMany(
      { entityType: 'AGENCY', entityId: agency._id },
      {
        $set: {
          verificationStatus: body.decision,
          reviewedBy: new mongoose.Types.ObjectId(req.auth!.userId),
          reviewedAt: new Date(),
          ...(body.remarks !== undefined ? { remarks: body.remarks } : {}),
        },
      },
    );

    await recordAuditEvent({
      actorId: req.auth!.userId,
      actorRole: req.auth!.role,
      action:
        body.decision === 'VERIFIED'
          ? 'AGENCY_VERIFICATION_APPROVED'
          : 'AGENCY_VERIFICATION_REJECTED',
      resourceType: 'Agency',
      resourceId: String(agency._id),
      correlationId: getCorrelationId(req),
      metadata: {
        previousStatus,
        decision: body.decision,
        ownerUserId: String(agency.ownerUserId),
        ...(body.remarks ? { remarks: body.remarks } : {}),
      },
    });

    res.status(200).json(agency.toJSON());
  }),
);

/**
 * GET /bookings - List all platform bookings with pagination and status filter.
 */
adminRouter.get(
  '/bookings',
  asyncHandler(async (req: Request, res: Response) => {
    const query = bookingsQuerySchema.parse(req.query);
    const filter: Record<string, unknown> = {};
    if (query.status && query.status !== 'ALL') {
      filter.status = query.status;
    }

    const skip = (query.page - 1) * query.limit;
    const [bookings, total] = await Promise.all([
      BookingModel.find(filter)
        .select('-__v')
        .populate('patientId', 'fullName email')
        .populate('nurseId', 'registrationNumber city')
        .populate('agencyId', 'name city')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(query.limit)
        .lean(),
      BookingModel.countDocuments(filter),
    ]);

    res.status(200).json({
      data: bookings,
      meta: buildPaginationMeta(query.page, query.limit, total),
    });
  }),
);

/**
 * GET /audit - Query audit trail newest-first with optional filters.
 */
adminRouter.get(
  '/audit',
  asyncHandler(async (req: Request, res: Response) => {
    const query = auditQuerySchema.parse(req.query);
    const filter: Record<string, unknown> = {};

    if (query.action) {
      filter.action = query.action;
    }
    if (query.actorRole) {
      filter.actorRole = query.actorRole;
    }

    const skip = (query.page - 1) * query.limit;
    const [events, total] = await Promise.all([
      AuditEventModel.find(filter)
        .select('-__v')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(query.limit)
        .lean(),
      AuditEventModel.countDocuments(filter),
    ]);

    res.status(200).json({
      data: events,
      meta: buildPaginationMeta(query.page, query.limit, total),
    });
  }),
);

/**
 * GET /audit/:eventId - Get single audit event detail.
 */
adminRouter.get(
  '/audit/:eventId',
  asyncHandler(async (req: Request, res: Response) => {
    const eventId = String(req.params.eventId ?? '');
    let event = await AuditEventModel.findOne({ eventId }).select('-__v').lean();

    if (!event && mongoose.isValidObjectId(eventId)) {
      event = await AuditEventModel.findById(eventId).select('-__v').lean();
    }

    if (!event) {
      throw notFoundError('Audit event not found.');
    }

    res.status(200).json(event);
  }),
);

/**
 * GET /logs - Structured operational activity feed with PII redacted.
 */
adminRouter.get(
  '/logs',
  asyncHandler(async (req: Request, res: Response) => {
    const query = logsQuerySchema.parse(req.query);

    const [auditEvents, securityEvents] = await Promise.all([
      AuditEventModel.find().select('-__v').sort({ createdAt: -1 }).limit(query.limit).lean(),
      LoginSecurityEventModel.find()
        .select('-__v')
        .sort({ createdAt: -1 })
        .limit(query.limit)
        .lean(),
    ]);

    const auditLogs = auditEvents.map((evt) => ({
      id: evt.eventId,
      source: 'AUDIT' as const,
      timestamp: evt.createdAt.toISOString(),
      level: 'INFO' as const,
      category: evt.action,
      message: `${evt.actorRole} performed ${evt.action} on ${evt.resourceType} (${evt.resourceId})`,
      actorRole: evt.actorRole,
      resourceType: evt.resourceType,
      resourceId: evt.resourceId,
      correlationId: evt.correlationId,
      details: redactPiiRecord(evt.metadata),
    }));

    const securityLogs = securityEvents.map((evt) => ({
      id: String(evt._id),
      source: 'SECURITY' as const,
      timestamp: evt.createdAt.toISOString(),
      level: evt.success ? ('INFO' as const) : ('WARN' as const),
      category: evt.eventType,
      message: `${evt.eventType} (${evt.success ? 'success' : 'failure'})`,
      details: {
        emailMasked: maskEmail(evt.email),
        ipMasked: maskIpAddress(evt.ipAddress),
        success: evt.success,
        detail: evt.detail,
      },
    }));

    const combined = [...auditLogs, ...securityLogs]
      .sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1))
      .slice(0, query.limit);

    res.status(200).json({
      data: combined,
      meta: {
        count: combined.length,
        limit: query.limit,
      },
    });
  }),
);

/**
 * GET /security - List login & security event feed.
 */
adminRouter.get(
  '/security',
  asyncHandler(async (req: Request, res: Response) => {
    const query = securityQuerySchema.parse(req.query);
    const filter: Record<string, unknown> = {};

    if (query.success !== undefined) {
      filter.success = query.success === 'true';
    }
    if (query.eventType) {
      filter.eventType = query.eventType;
    }

    const skip = (query.page - 1) * query.limit;
    const [events, total] = await Promise.all([
      LoginSecurityEventModel.find(filter)
        .select('-__v')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(query.limit)
        .lean(),
      LoginSecurityEventModel.countDocuments(filter),
    ]);

    res.status(200).json({
      data: events,
      meta: buildPaginationMeta(query.page, query.limit, total),
    });
  }),
);

/**
 * GET /health - Admin system health summary.
 */
adminRouter.get(
  '/health',
  asyncHandler(async (_req: Request, res: Response) => {
    const mongodb = isMongoHealthy();
    const [redis, rustfs] = await Promise.all([isRedisHealthy(), isRustFSHealthy()]);

    res.status(200).json({
      status: mongodb && redis && rustfs ? 'healthy' : mongodb ? 'degraded' : 'unhealthy',
      mongodb,
      redis,
      rustfs,
      uptime: Math.floor(process.uptime()),
      memory: process.memoryUsage(),
      timestamp: new Date().toISOString(),
    });
  }),
);
