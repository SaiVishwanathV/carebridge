import crypto from 'node:crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import type {
  BookingDTO,
  BookingStatus,
  PaginatedResponse,
  PaginationMeta,
} from '@carebridge/shared-types';
import { conflictError, forbiddenError, notFoundError, validationError } from '../../common/errors';
import { requireAuth } from '../../common/middleware/auth';
import { ADMIN_ROLES, requireRole } from '../../common/middleware/rbac';
import { isUnavailableUser } from '../../common/unavailableUsers';
import { validateBody, validateQuery } from '../../common/middleware/validate';
import {
  AgencyModel,
  BOOKING_STATUSES,
  BookingModel,
  NurseProfileModel,
  PaymentTransactionModel,
  ServiceCategoryModel,
  type BookingDocument,
} from '../../models';
import { recordAuditEvent } from '../audit/audit.service';
import { enqueueBookingEvent } from '../notifications/bookingEvents';
import { withNurseLock } from './nurseLock';

export const bookingsRouter = Router();

bookingsRouter.use(requireAuth);

const createBookingSchema = z.object({
  providerType: z.enum(['INDEPENDENT_NURSE', 'AGENCY']),
  nurseId: z.string().trim().optional(),
  agencyId: z.string().trim().optional(),
  serviceCategoryId: z.string().trim().min(1, 'serviceCategoryId is required'),
  scheduledStart: z.coerce.date(),
  durationHours: z.coerce.number().int().min(1).max(24),
  city: z.string().trim().min(1, 'city is required'),
  addressSummary: z.string().trim().min(1, 'addressSummary is required'),
  careRecipientName: z.string().trim().min(1, 'careRecipientName is required'),
  clinicalNotes: z.string().trim().max(2000).optional(),
});

const listBookingsQuerySchema = z.object({
  status: z.enum(BOOKING_STATUSES as [BookingStatus, ...BookingStatus[]]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const reasonBodySchema = z
  .object({
    reason: z.string().trim().max(500).optional(),
    note: z.string().trim().max(500).optional(),
  })
  .optional();

const assignNurseSchema = z.object({
  nurseId: z.string().trim().min(1, 'nurseId is required'),
});

function toBookingDTO(doc: BookingDocument): BookingDTO {
  return {
    id: doc._id.toString(),
    bookingCode: doc.bookingCode,
    patientId: doc.patientId.toString(),
    providerType: doc.providerType,
    ...(doc.nurseId ? { nurseId: doc.nurseId.toString() } : {}),
    ...(doc.agencyId ? { agencyId: doc.agencyId.toString() } : {}),
    ...(doc.assignedNurseId ? { assignedNurseId: doc.assignedNurseId.toString() } : {}),
    serviceCategoryId: doc.serviceCategoryId.toString(),
    serviceName: doc.serviceName,
    status: doc.status,
    scheduledStart: doc.scheduledStart.toISOString(),
    durationHours: doc.durationHours,
    city: doc.city,
    addressSummary: doc.addressSummary,
    careRecipientName: doc.careRecipientName,
    ...(doc.clinicalNotes ? { clinicalNotes: doc.clinicalNotes } : {}),
    serviceRateInr: doc.serviceRateInr,
    platformFeeInr: doc.platformFeeInr,
    totalAmountInr: doc.totalAmountInr,
    paymentStatus: doc.paymentStatus,
    timeline: doc.timeline.map((entry) => ({
      status: entry.status,
      timestamp: entry.timestamp.toISOString(),
      actorRole: entry.actorRole,
      ...(entry.note ? { note: entry.note } : {}),
    })),
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

function buildPaginationMeta(page: number, limit: number, total: number): PaginationMeta {
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
  return {
    page,
    limit,
    total,
    totalPages,
    hasNext: page < totalPages,
    hasPrev: page > 1,
  };
}

function generateBookingCode(): string {
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `BK-2026-${suffix}`;
}

function getCorrelationId(req: Request): string | undefined {
  const header = req.headers['x-request-id'];
  return typeof header === 'string' && header.trim() ? header.trim() : undefined;
}

async function assertBookingAccess(req: Request, booking: BookingDocument): Promise<void> {
  const auth = req.auth!;
  if (ADMIN_ROLES.includes(auth.role)) {
    return;
  }
  if (auth.role === 'PATIENT') {
    if (booking.patientId.toString() === auth.userId) {
      return;
    }
    throw forbiddenError('FORBIDDEN_INSUFFICIENT_PERMISSIONS', 'You do not have access to this booking.');
  }
  if (auth.role === 'INDEPENDENT_NURSE') {
    const nurse = await NurseProfileModel.findOne({ userId: auth.userId }).select('_id').lean();
    if (
      nurse &&
      (booking.nurseId?.toString() === nurse._id.toString() ||
        booking.assignedNurseId?.toString() === nurse._id.toString())
    ) {
      return;
    }
    throw forbiddenError('FORBIDDEN_INSUFFICIENT_PERMISSIONS', 'You do not have access to this booking.');
  }
  if (auth.role === 'AGENCY_OWNER' || auth.role === 'AGENCY_STAFF') {
    const agency = await AgencyModel.findOne({
      $or: [{ ownerUserId: auth.userId }, { staffUserIds: auth.userId }],
    })
      .select('_id')
      .lean();
    if (agency && booking.agencyId?.toString() === agency._id.toString()) {
      return;
    }
    throw forbiddenError('FORBIDDEN_INSUFFICIENT_PERMISSIONS', 'You do not have access to this booking.');
  }
  throw forbiddenError('FORBIDDEN_INSUFFICIENT_PERMISSIONS', 'You do not have access to this booking.');
}

async function findBookingOrThrow(rawBookingId: string | string[] | undefined): Promise<BookingDocument> {
  const bookingId = Array.isArray(rawBookingId) ? rawBookingId[0] : rawBookingId;
  if (!bookingId || !mongoose.Types.ObjectId.isValid(bookingId)) {
    throw notFoundError('Booking not found.');
  }
  const booking = await BookingModel.findById(bookingId);
  if (!booking) {
    throw notFoundError('Booking not found.');
  }
  return booking;
}

const OCCUPYING_STATUSES: BookingStatus[] = ['REQUESTED', 'ACCEPTED', 'ASSIGNED', 'IN_PROGRESS'];

async function assertNurseIsFree(
  nurseId: mongoose.Types.ObjectId,
  start: Date,
  durationHours: number,
  excludeBookingId?: unknown,
): Promise<void> {
  const end = start.getTime() + durationHours * 3600_000;
  const candidates = await BookingModel.find({
    $or: [{ nurseId }, { assignedNurseId: nurseId }],
    status: { $in: OCCUPYING_STATUSES },
    scheduledStart: { $lt: new Date(end) },
    ...(excludeBookingId ? { _id: { $ne: excludeBookingId } } : {}),
  })
    .select('scheduledStart durationHours')
    .lean();
  const clash = candidates.some(
    (b) => b.scheduledStart.getTime() + b.durationHours * 3600_000 > start.getTime(),
  );
  if (clash) {
    throw conflictError('BOOKING_SLOT_UNAVAILABLE', 'This nurse already has a booking during that time.');
  }
}

async function refundIfPaid(booking: BookingDocument): Promise<void> {
  if (booking.paymentStatus !== 'CAPTURED') return;
  // Test mode: the refund is recorded only; no payment gateway is called.
  booking.paymentStatus = 'REFUNDED';
  await PaymentTransactionModel.updateMany(
    { bookingId: booking._id, status: 'CAPTURED' },
    { $set: { status: 'REFUNDED' } },
  );
}

bookingsRouter.post(
  '/',
  requireRole('PATIENT'),
  validateBody(createBookingSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const auth = req.auth!;
      const body = req.body as z.infer<typeof createBookingSchema>;
      const rawIdempotencyKey = req.headers['idempotency-key'];
      const idempotencyKey =
        typeof rawIdempotencyKey === 'string' && rawIdempotencyKey.trim()
          ? rawIdempotencyKey.trim()
          : `auto_${crypto.randomUUID()}`;

      const existingBooking = await BookingModel.findOne({ idempotencyKey });
      if (existingBooking) {
        if (existingBooking.patientId.toString() !== auth.userId) {
          throw conflictError(
            'IDEMPOTENCY_CONFLICT',
            'Idempotency-Key has already been used by another patient.'
          );
        }
        res.status(200).json(toBookingDTO(existingBooking));
        return;
      }

      if (!mongoose.Types.ObjectId.isValid(body.serviceCategoryId)) {
        throw validationError([
          {
            field: 'serviceCategoryId',
            location: 'body',
            code: 'VALIDATION_ERROR',
            message: 'Invalid serviceCategoryId format.',
          },
        ]);
      }

      if (body.scheduledStart.getTime() <= Date.now()) {
        throw validationError([
          {
            field: 'scheduledStart',
            location: 'body',
            code: 'VALIDATION_ERROR',
            message: 'scheduledStart cannot be in the past.',
          },
        ]);
      }

      let nurseObjectId: mongoose.Types.ObjectId | null = null;
      let agencyObjectId: mongoose.Types.ObjectId | null = null;
      let providerHourlyRate = 0;

      if (body.providerType === 'INDEPENDENT_NURSE') {
        if (!body.nurseId || !mongoose.Types.ObjectId.isValid(body.nurseId)) {
          throw validationError([
            {
              field: 'nurseId',
              location: 'body',
              code: 'VALIDATION_ERROR',
              message: 'Valid nurseId is required for INDEPENDENT_NURSE bookings.',
            },
          ]);
        }
        const nurse = await NurseProfileModel.findById(body.nurseId);
        if (!nurse || (await isUnavailableUser(nurse.userId))) {
          throw notFoundError('Nurse profile not found.');
        }
        if (nurse.verificationStatus !== 'VERIFIED') {
          throw forbiddenError(
            'VERIFICATION_REQUIRED',
            'Selected nurse must be verified before accepting bookings.'
          );
        }
        nurseObjectId = nurse._id as mongoose.Types.ObjectId;
        providerHourlyRate = nurse.hourlyRateInr;
      } else {
        if (!body.agencyId || !mongoose.Types.ObjectId.isValid(body.agencyId)) {
          throw validationError([
            {
              field: 'agencyId',
              location: 'body',
              code: 'VALIDATION_ERROR',
              message: 'Valid agencyId is required for AGENCY bookings.',
            },
          ]);
        }
        const agency = await AgencyModel.findById(body.agencyId);
        if (!agency || (await isUnavailableUser(agency.ownerUserId))) {
          throw notFoundError('Agency not found.');
        }
        if (agency.verificationStatus !== 'VERIFIED') {
          throw forbiddenError(
            'VERIFICATION_REQUIRED',
            'Selected agency must be verified before accepting bookings.'
          );
        }
        agencyObjectId = agency._id as mongoose.Types.ObjectId;
        providerHourlyRate = agency.startingRateInr;
      }

      const serviceCategory = await ServiceCategoryModel.findById(body.serviceCategoryId);
      if (!serviceCategory || !serviceCategory.isActive) {
        throw notFoundError('Active service category not found.');
      }

      const unitRate = providerHourlyRate > 0 ? providerHourlyRate : serviceCategory.basePriceInr;
      const serviceRateInr = Math.round(unitRate * body.durationHours);
      const platformFeeInr = Math.round(serviceRateInr * 0.1);
      const totalAmountInr = serviceRateInr + platformFeeInr;

      const createBooking = () => BookingModel.create({
        bookingCode: generateBookingCode(),
        patientId: new mongoose.Types.ObjectId(auth.userId),
        providerType: body.providerType,
        nurseId: nurseObjectId,
        agencyId: agencyObjectId,
        serviceCategoryId: serviceCategory._id,
        serviceName: serviceCategory.name,
        status: 'REQUESTED',
        scheduledStart: body.scheduledStart,
        durationHours: body.durationHours,
        city: body.city,
        addressSummary: body.addressSummary,
        careRecipientName: body.careRecipientName,
        ...(body.clinicalNotes ? { clinicalNotes: body.clinicalNotes } : {}),
        serviceRateInr,
        platformFeeInr,
        totalAmountInr,
        paymentStatus: 'PENDING',
        idempotencyKey,
        timeline: [
          {
            status: 'REQUESTED',
            timestamp: new Date(),
            actorRole: auth.role,
            note: 'Booking requested by patient.',
          },
        ],
      });

      const booking = nurseObjectId
        ? await withNurseLock(nurseObjectId.toString(), async () => {
            await assertNurseIsFree(nurseObjectId, body.scheduledStart, body.durationHours);
            return createBooking();
          })
        : await createBooking();

      await enqueueBookingEvent('booking.created', booking);

      await recordAuditEvent({
        actorId: auth.userId,
        actorRole: auth.role,
        action: 'BOOKING_CREATED',
        resourceType: 'Booking',
        resourceId: booking._id.toString(),
        correlationId: getCorrelationId(req),
        metadata: {
          bookingCode: booking.bookingCode,
          providerType: booking.providerType,
          totalAmountInr: booking.totalAmountInr,
        },
      });

      res.status(201).json(toBookingDTO(booking));
    } catch (err) {
      next(err);
    }
  }
);

bookingsRouter.get(
  '/',
  validateQuery(listBookingsQuerySchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const auth = req.auth!;
      const { status, page, limit } = req.query as unknown as z.infer<typeof listBookingsQuerySchema>;
      const filter: Record<string, unknown> = {};

      if (status) {
        filter.status = status;
      }

      if (auth.role === 'PATIENT') {
        filter.patientId = new mongoose.Types.ObjectId(auth.userId);
      } else if (auth.role === 'INDEPENDENT_NURSE') {
        const nurse = await NurseProfileModel.findOne({ userId: auth.userId }).select('_id').lean();
        if (!nurse) {
          const empty: PaginatedResponse<BookingDTO> = {
            data: [],
            meta: buildPaginationMeta(page, limit, 0),
          };
          res.json(empty);
          return;
        }
        filter.$or = [{ nurseId: nurse._id }, { assignedNurseId: nurse._id }];
      } else if (auth.role === 'AGENCY_OWNER' || auth.role === 'AGENCY_STAFF') {
        const agency = await AgencyModel.findOne({
          $or: [{ ownerUserId: auth.userId }, { staffUserIds: auth.userId }],
        })
          .select('_id')
          .lean();
        if (!agency) {
          const empty: PaginatedResponse<BookingDTO> = {
            data: [],
            meta: buildPaginationMeta(page, limit, 0),
          };
          res.json(empty);
          return;
        }
        filter.agencyId = agency._id;
      } else if (!ADMIN_ROLES.includes(auth.role)) {
        throw forbiddenError('FORBIDDEN_INSUFFICIENT_PERMISSIONS', 'Role cannot list bookings.');
      }

      const skip = (page - 1) * limit;
      const [docs, total] = await Promise.all([
        BookingModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
        BookingModel.countDocuments(filter),
      ]);

      const response: PaginatedResponse<BookingDTO> = {
        data: docs.map(toBookingDTO),
        meta: buildPaginationMeta(page, limit, total),
      };
      res.json(response);
    } catch (err) {
      next(err);
    }
  }
);

/** Weekly working hours and taken times for a nurse. Times only: no patient details. */
bookingsRouter.get('/availability', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const nurseId = String(req.query.nurseId ?? '');
    if (!mongoose.Types.ObjectId.isValid(nurseId)) {
      throw validationError([
        { field: 'nurseId', location: 'query', code: 'VALIDATION_ERROR', message: 'A valid nurseId is required.' },
      ]);
    }
    const nurse = await NurseProfileModel.findById(nurseId).select('availabilitySlots isAvailable').lean();
    if (!nurse) throw notFoundError('Nurse profile not found.');

    const bookings = await BookingModel.find({
      $or: [{ nurseId: nurse._id }, { assignedNurseId: nurse._id }],
      status: { $in: OCCUPYING_STATUSES },
      scheduledStart: { $gt: new Date(Date.now() - 31 * 24 * 3600_000) },
    })
      .select('scheduledStart durationHours')
      .lean();

    res.json({
      isAvailable: nurse.isAvailable,
      weeklyHours: (nurse.availabilitySlots ?? [])
        .filter((slot) => slot.isActive)
        .map(({ dayOfWeek, startTime, endTime }) => ({ dayOfWeek, startTime, endTime })),
      busy: bookings
        .map((item) => ({
          start: item.scheduledStart.toISOString(),
          end: new Date(item.scheduledStart.getTime() + item.durationHours * 3600_000).toISOString(),
        }))
        .filter((range) => Date.parse(range.end) > Date.now()),
    });
  } catch (err) {
    next(err);
  }
});

bookingsRouter.get('/:bookingId', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const booking = await findBookingOrThrow(req.params.bookingId);
    await assertBookingAccess(req, booking);
    res.json(toBookingDTO(booking));
  } catch (err) {
    next(err);
  }
});

bookingsRouter.post(
  '/:bookingId/accept',
  requireRole('INDEPENDENT_NURSE', 'AGENCY_OWNER', 'AGENCY_STAFF'),
  validateBody(reasonBodySchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const auth = req.auth!;
      const booking = await findBookingOrThrow(req.params.bookingId);
      await assertBookingAccess(req, booking);

      if (booking.status !== 'REQUESTED') {
        throw conflictError(
          'INVALID_STATE_TRANSITION',
          `Cannot accept booking in status ${booking.status}. Expected REQUESTED.`
        );
      }

      const body = req.body as z.infer<typeof reasonBodySchema>;
      booking.status = 'ACCEPTED';
      booking.timeline.push({
        status: 'ACCEPTED',
        timestamp: new Date(),
        actorRole: auth.role,
        note: body?.note ?? 'Booking accepted by provider.',
      });
      await booking.save();

      await enqueueBookingEvent('booking.accepted', booking);

      await recordAuditEvent({
        actorId: auth.userId,
        actorRole: auth.role,
        action: 'BOOKING_ACCEPTED',
        resourceType: 'Booking',
        resourceId: booking._id.toString(),
        correlationId: getCorrelationId(req),
        metadata: { bookingCode: booking.bookingCode },
      });

      res.json(toBookingDTO(booking));
    } catch (err) {
      next(err);
    }
  }
);

bookingsRouter.post(
  '/:bookingId/reject',
  requireRole('INDEPENDENT_NURSE', 'AGENCY_OWNER', 'AGENCY_STAFF'),
  validateBody(reasonBodySchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const auth = req.auth!;
      const booking = await findBookingOrThrow(req.params.bookingId);
      await assertBookingAccess(req, booking);

      if (booking.status !== 'REQUESTED') {
        throw conflictError(
          'INVALID_STATE_TRANSITION',
          `Cannot reject booking in status ${booking.status}. Expected REQUESTED.`
        );
      }

      const body = req.body as z.infer<typeof reasonBodySchema>;
      const reason = body?.reason ?? body?.note ?? 'Booking rejected by provider.';

      booking.status = 'REJECTED';
      await refundIfPaid(booking);
      booking.timeline.push({
        status: 'REJECTED',
        timestamp: new Date(),
        actorRole: auth.role,
        note: reason,
      });
      await booking.save();

      await enqueueBookingEvent('booking.rejected', booking);

      await recordAuditEvent({
        actorId: auth.userId,
        actorRole: auth.role,
        action: 'BOOKING_REJECTED',
        resourceType: 'Booking',
        resourceId: booking._id.toString(),
        correlationId: getCorrelationId(req),
        metadata: { bookingCode: booking.bookingCode, reason },
      });

      res.json(toBookingDTO(booking));
    } catch (err) {
      next(err);
    }
  }
);

bookingsRouter.post(
  '/:bookingId/assign',
  requireRole('AGENCY_OWNER', 'AGENCY_STAFF'),
  validateBody(assignNurseSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const auth = req.auth!;
      const booking = await findBookingOrThrow(req.params.bookingId);
      await assertBookingAccess(req, booking);

      if (booking.status !== 'ACCEPTED') {
        throw conflictError(
          'INVALID_STATE_TRANSITION',
          `Cannot assign nurse when booking is in status ${booking.status}. Expected ACCEPTED.`
        );
      }

      const { nurseId } = req.body as z.infer<typeof assignNurseSchema>;
      if (!mongoose.Types.ObjectId.isValid(nurseId)) {
        throw validationError([
          {
            field: 'nurseId',
            location: 'body',
            code: 'VALIDATION_ERROR',
            message: 'Invalid nurseId format.',
          },
        ]);
      }

      const nurse = await NurseProfileModel.findById(nurseId);
      if (!nurse || (await isUnavailableUser(nurse.userId))) {
        throw notFoundError('Nurse profile not found.');
      }

      if (!booking.agencyId || nurse.agencyId?.toString() !== booking.agencyId.toString()) {
        throw forbiddenError(
          'FORBIDDEN_INSUFFICIENT_PERMISSIONS',
          'Selected nurse does not belong to this agency.'
        );
      }

      if (nurse.verificationStatus !== 'VERIFIED') {
        throw forbiddenError(
          'VERIFICATION_REQUIRED',
          'Assigned nurse must be verified before assignment.'
        );
      }

      await withNurseLock(nurse._id.toString(), async () => {
        await assertNurseIsFree(
          nurse._id as mongoose.Types.ObjectId,
          booking.scheduledStart,
          booking.durationHours,
          booking._id,
        );

        booking.assignedNurseId = nurse._id as mongoose.Types.ObjectId;
        booking.status = 'ASSIGNED';
        booking.timeline.push({
          status: 'ASSIGNED',
          timestamp: new Date(),
          actorRole: auth.role,
          note: `Assigned nurse ${nurse._id.toString()}.`,
        });
        await booking.save();
      });
      await enqueueBookingEvent('booking.assigned', booking);

      await recordAuditEvent({
        actorId: auth.userId,
        actorRole: auth.role,
        action: 'BOOKING_ASSIGNED',
        resourceType: 'Booking',
        resourceId: booking._id.toString(),
        correlationId: getCorrelationId(req),
        metadata: { bookingCode: booking.bookingCode, assignedNurseId: nurse._id.toString() },
      });

      res.json(toBookingDTO(booking));
    } catch (err) {
      next(err);
    }
  }
);

bookingsRouter.post(
  '/:bookingId/start',
  requireRole('INDEPENDENT_NURSE', 'AGENCY_OWNER', 'AGENCY_STAFF'),
  validateBody(reasonBodySchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const auth = req.auth!;
      const booking = await findBookingOrThrow(req.params.bookingId);
      await assertBookingAccess(req, booking);

      if (booking.status !== 'ACCEPTED' && booking.status !== 'ASSIGNED') {
        throw conflictError(
          'INVALID_STATE_TRANSITION',
          `Cannot start booking in status ${booking.status}. Expected ACCEPTED or ASSIGNED.`
        );
      }

      if (booking.paymentStatus !== 'CAPTURED') {
        throw conflictError(
          'INVALID_STATE_TRANSITION',
          'Cannot start the visit until the patient has paid for this booking.'
        );
      }

      const body = req.body as z.infer<typeof reasonBodySchema>;
      booking.status = 'IN_PROGRESS';
      booking.timeline.push({
        status: 'IN_PROGRESS',
        timestamp: new Date(),
        actorRole: auth.role,
        note: body?.note ?? 'Care visit started.',
      });
      await booking.save();

      await recordAuditEvent({
        actorId: auth.userId,
        actorRole: auth.role,
        action: 'BOOKING_STARTED',
        resourceType: 'Booking',
        resourceId: booking._id.toString(),
        correlationId: getCorrelationId(req),
        metadata: { bookingCode: booking.bookingCode },
      });

      res.json(toBookingDTO(booking));
    } catch (err) {
      next(err);
    }
  }
);

bookingsRouter.post(
  '/:bookingId/complete',
  requireRole('INDEPENDENT_NURSE', 'AGENCY_OWNER', 'AGENCY_STAFF'),
  validateBody(reasonBodySchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const auth = req.auth!;
      const booking = await findBookingOrThrow(req.params.bookingId);
      await assertBookingAccess(req, booking);

      if (booking.status !== 'IN_PROGRESS') {
        throw conflictError(
          'INVALID_STATE_TRANSITION',
          `Cannot complete booking in status ${booking.status}. Expected IN_PROGRESS.`
        );
      }

      const body = req.body as z.infer<typeof reasonBodySchema>;
      booking.status = 'COMPLETED';
      booking.timeline.push({
        status: 'COMPLETED',
        timestamp: new Date(),
        actorRole: auth.role,
        note: body?.note ?? 'Care visit completed.',
      });
      await booking.save();

      await recordAuditEvent({
        actorId: auth.userId,
        actorRole: auth.role,
        action: 'BOOKING_COMPLETED',
        resourceType: 'Booking',
        resourceId: booking._id.toString(),
        correlationId: getCorrelationId(req),
        metadata: { bookingCode: booking.bookingCode },
      });

      res.json(toBookingDTO(booking));
    } catch (err) {
      next(err);
    }
  }
);

bookingsRouter.post(
  '/:bookingId/cancel',
  requireRole('PATIENT', 'INDEPENDENT_NURSE', 'AGENCY_OWNER', ...ADMIN_ROLES),
  validateBody(reasonBodySchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const auth = req.auth!;
      const booking = await findBookingOrThrow(req.params.bookingId);
      await assertBookingAccess(req, booking);

      if (
        booking.status !== 'REQUESTED' &&
        booking.status !== 'ACCEPTED' &&
        booking.status !== 'ASSIGNED'
      ) {
        throw conflictError(
          'INVALID_STATE_TRANSITION',
          `Cannot cancel booking in status ${booking.status}. Expected REQUESTED, ACCEPTED, or ASSIGNED.`
        );
      }

      const body = req.body as z.infer<typeof reasonBodySchema>;
      const reason = body?.reason ?? body?.note ?? `Booking cancelled by ${auth.role}.`;

      booking.status = 'CANCELLED';
      await refundIfPaid(booking);
      booking.timeline.push({
        status: 'CANCELLED',
        timestamp: new Date(),
        actorRole: auth.role,
        note: reason,
      });
      await booking.save();

      await enqueueBookingEvent('booking.cancelled', booking);

      await recordAuditEvent({
        actorId: auth.userId,
        actorRole: auth.role,
        action: 'BOOKING_CANCELLED',
        resourceType: 'Booking',
        resourceId: booking._id.toString(),
        correlationId: getCorrelationId(req),
        metadata: { bookingCode: booking.bookingCode, reason },
      });

      res.json(toBookingDTO(booking));
    } catch (err) {
      next(err);
    }
  }
);
