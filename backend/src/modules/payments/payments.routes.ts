import crypto from 'node:crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import type { PaginatedResponse, PaginationMeta, PaymentStatus } from '@carebridge/shared-types';
import { env } from '../../config/env';
import { conflictError, forbiddenError, notFoundError, validationError } from '../../common/errors';
import { requireAuth } from '../../common/middleware/auth';
import { ADMIN_ROLES, requireRole } from '../../common/middleware/rbac';
import { validateBody, validateQuery } from '../../common/middleware/validate';
import {
  AgencyModel,
  BookingModel,
  NurseProfileModel,
  PaymentTransactionModel,
  type PaymentTransactionDocument,
} from '../../models';
import { recordAuditEvent } from '../audit/audit.service';

export const paymentsRouter = Router();

paymentsRouter.use(requireAuth);

const createOrderSchema = z.object({
  bookingId: z.string().trim().min(1, 'bookingId is required'),
});

const verifyPaymentSchema = z.object({
  bookingId: z.string().trim().min(1, 'bookingId is required'),
  razorpayOrderId: z.string().trim().min(1, 'razorpayOrderId is required'),
  razorpayPaymentId: z.string().trim().optional(),
  razorpaySignature: z.string().trim().optional(),
});

const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export interface PaymentTransactionDTO {
  id: string;
  bookingId: string;
  patientId: string;
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  amountInr: number;
  currency: string;
  status: PaymentStatus;
  testMode: boolean;
  createdAt: string;
  updatedAt: string;
}

function toPaymentTransactionDTO(doc: PaymentTransactionDocument): PaymentTransactionDTO {
  return {
    id: doc._id.toString(),
    bookingId: doc.bookingId.toString(),
    patientId: doc.patientId.toString(),
    razorpayOrderId: doc.razorpayOrderId,
    ...(doc.razorpayPaymentId ? { razorpayPaymentId: doc.razorpayPaymentId } : {}),
    amountInr: doc.amountInr,
    currency: doc.currency,
    status: doc.status,
    testMode: doc.testMode,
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

function getCorrelationId(req: Request): string | undefined {
  const header = req.headers['x-request-id'];
  return typeof header === 'string' && header.trim() ? header.trim() : undefined;
}

paymentsRouter.post(
  '/orders',
  requireRole('PATIENT'),
  validateBody(createOrderSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const auth = req.auth!;
      const { bookingId } = req.body as z.infer<typeof createOrderSchema>;

      if (!mongoose.Types.ObjectId.isValid(bookingId)) {
        throw validationError([
          {
            field: 'bookingId',
            location: 'body',
            code: 'VALIDATION_ERROR',
            message: 'Invalid bookingId format.',
          },
        ]);
      }

      const rawIdempotencyKey = req.headers['idempotency-key'];
      const idempotencyKey =
        typeof rawIdempotencyKey === 'string' && rawIdempotencyKey.trim()
          ? rawIdempotencyKey.trim()
          : `pay_order_${crypto.randomUUID()}`;

      const existingTx = await PaymentTransactionModel.findOne({ idempotencyKey });
      if (existingTx) {
        if (existingTx.patientId.toString() !== auth.userId) {
          throw conflictError(
            'IDEMPOTENCY_CONFLICT',
            'Idempotency-Key has already been used by another patient.'
          );
        }
        res.status(200).json({
          orderId: existingTx.razorpayOrderId,
          amountInr: existingTx.amountInr,
          amountPaise: existingTx.amountInr * 100,
          currency: existingTx.currency,
          keyId: env.RAZORPAY_KEY_ID,
          testMode: existingTx.testMode,
          bookingId: existingTx.bookingId.toString(),
          transaction: toPaymentTransactionDTO(existingTx),
        });
        return;
      }

      const booking = await BookingModel.findById(bookingId);
      if (!booking) {
        throw notFoundError('Booking not found.');
      }
      if (booking.patientId.toString() !== auth.userId) {
        throw forbiddenError(
          'FORBIDDEN_INSUFFICIENT_PERMISSIONS',
          'You can only create payment orders for your own bookings.'
        );
      }
      if (booking.status === 'CANCELLED' || booking.status === 'REJECTED') {
        throw conflictError('INVALID_STATE_TRANSITION', `Cannot pay for a ${booking.status} booking.`);
      }
      if (booking.paymentStatus === 'CAPTURED') {
        throw conflictError('RESOURCE_CONFLICT', 'Payment for this booking is already captured.');
      }

      const razorpayOrderId = `order_test_${crypto.randomBytes(8).toString('hex')}`;
      const transaction = await PaymentTransactionModel.create({
        bookingId: booking._id,
        patientId: new mongoose.Types.ObjectId(auth.userId),
        razorpayOrderId,
        amountInr: booking.totalAmountInr,
        currency: 'INR',
        status: 'PENDING',
        idempotencyKey,
        testMode: true,
      });

      res.status(201).json({
        orderId: transaction.razorpayOrderId,
        amountInr: transaction.amountInr,
        amountPaise: transaction.amountInr * 100,
        currency: transaction.currency,
        keyId: env.RAZORPAY_KEY_ID,
        testMode: transaction.testMode,
        bookingId: booking._id.toString(),
        transaction: toPaymentTransactionDTO(transaction),
      });
    } catch (err) {
      next(err);
    }
  }
);

paymentsRouter.post(
  '/verify',
  requireRole('PATIENT'),
  validateBody(verifyPaymentSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const auth = req.auth!;
      const { bookingId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body as z.infer<
        typeof verifyPaymentSchema
      >;

      if (!mongoose.Types.ObjectId.isValid(bookingId)) {
        throw validationError([
          {
            field: 'bookingId',
            location: 'body',
            code: 'VALIDATION_ERROR',
            message: 'Invalid bookingId format.',
          },
        ]);
      }

      const transaction = await PaymentTransactionModel.findOne({
        razorpayOrderId,
        bookingId: new mongoose.Types.ObjectId(bookingId),
        patientId: new mongoose.Types.ObjectId(auth.userId),
      });
      if (!transaction) {
        throw notFoundError('Payment transaction not found for this order.');
      }

      const booking = await BookingModel.findById(bookingId);
      if (!booking) {
        throw notFoundError('Booking not found.');
      }

      if (transaction.status === 'CAPTURED') {
        res.status(200).json({
          verified: true,
          status: transaction.status,
          bookingId: booking._id.toString(),
          paymentStatus: booking.paymentStatus,
          transaction: toPaymentTransactionDTO(transaction),
        });
        return;
      }

      if (booking.status === 'CANCELLED' || booking.status === 'REJECTED') {
        throw conflictError('INVALID_STATE_TRANSITION', `Cannot pay for a ${booking.status} booking.`);
      }

      // With placeholder keys payments are simulated. With real keys the signature must match.
      if (!env.RAZORPAY_KEY_SECRET.includes('placeholder')) {
        const expected = crypto
          .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
          .update(`${razorpayOrderId}|${razorpayPaymentId ?? ''}`)
          .digest('hex');
        const given = Buffer.from(razorpaySignature ?? '');
        if (
          given.length !== expected.length ||
          !crypto.timingSafeEqual(given, Buffer.from(expected))
        ) {
          throw forbiddenError('PAYMENT_SIGNATURE_INVALID', 'Payment signature verification failed.');
        }
      }

      const resolvedPaymentId =
        razorpayPaymentId && razorpayPaymentId.trim()
          ? razorpayPaymentId.trim()
          : `pay_test_${crypto.randomBytes(8).toString('hex')}`;

      transaction.status = 'CAPTURED';
      transaction.razorpayPaymentId = resolvedPaymentId;
      await transaction.save();

      booking.paymentStatus = 'CAPTURED';
      await booking.save();

      await recordAuditEvent({
        actorId: auth.userId,
        actorRole: auth.role,
        action: 'PAYMENT_CAPTURED',
        resourceType: 'PaymentTransaction',
        resourceId: transaction._id.toString(),
        correlationId: getCorrelationId(req),
        metadata: {
          bookingId: booking._id.toString(),
          bookingCode: booking.bookingCode,
          razorpayOrderId: transaction.razorpayOrderId,
          razorpayPaymentId: resolvedPaymentId,
          amountInr: transaction.amountInr,
          testMode: transaction.testMode,
        },
      });

      res.json({
        verified: true,
        status: transaction.status,
        bookingId: booking._id.toString(),
        paymentStatus: booking.paymentStatus,
        transaction: toPaymentTransactionDTO(transaction),
      });
    } catch (err) {
      next(err);
    }
  }
);

paymentsRouter.get(
  '/transactions',
  validateQuery(paginationQuerySchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const auth = req.auth!;
      const { page, limit } = req.query as unknown as z.infer<typeof paginationQuerySchema>;
      const filter: Record<string, unknown> = {};

      if (auth.role === 'PATIENT') {
        filter.patientId = new mongoose.Types.ObjectId(auth.userId);
      } else if (auth.role === 'INDEPENDENT_NURSE') {
        const nurse = await NurseProfileModel.findOne({ userId: auth.userId }).select('_id').lean();
        if (!nurse) {
          const empty: PaginatedResponse<PaymentTransactionDTO> = {
            data: [],
            meta: buildPaginationMeta(page, limit, 0),
          };
          res.json(empty);
          return;
        }
        const bookingIds = await BookingModel.find({
          $or: [{ nurseId: nurse._id }, { assignedNurseId: nurse._id }],
        }).distinct('_id');
        filter.bookingId = { $in: bookingIds };
      } else if (auth.role === 'AGENCY_OWNER' || auth.role === 'AGENCY_STAFF') {
        const agency = await AgencyModel.findOne({
          $or: [{ ownerUserId: auth.userId }, { staffUserIds: auth.userId }],
        })
          .select('_id')
          .lean();
        if (!agency) {
          const empty: PaginatedResponse<PaymentTransactionDTO> = {
            data: [],
            meta: buildPaginationMeta(page, limit, 0),
          };
          res.json(empty);
          return;
        }
        const bookingIds = await BookingModel.find({ agencyId: agency._id }).distinct('_id');
        filter.bookingId = { $in: bookingIds };
      } else if (!ADMIN_ROLES.includes(auth.role)) {
        throw forbiddenError('FORBIDDEN_INSUFFICIENT_PERMISSIONS', 'Role cannot list transactions.');
      }

      const skip = (page - 1) * limit;
      const [docs, total] = await Promise.all([
        PaymentTransactionModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
        PaymentTransactionModel.countDocuments(filter),
      ]);

      const response: PaginatedResponse<PaymentTransactionDTO> = {
        data: docs.map(toPaymentTransactionDTO),
        meta: buildPaginationMeta(page, limit, total),
      };
      res.json(response);
    } catch (err) {
      next(err);
    }
  }
);

paymentsRouter.get(
  '/payouts',
  requireRole('INDEPENDENT_NURSE', 'AGENCY_OWNER', 'AGENCY_STAFF', ...ADMIN_ROLES),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const auth = req.auth!;
      const filter: Record<string, unknown> = { paymentStatus: 'CAPTURED' };

      if (auth.role === 'INDEPENDENT_NURSE') {
        const nurse = await NurseProfileModel.findOne({ userId: auth.userId }).select('_id').lean();
        if (!nurse) {
          res.json({
            summary: {
              totalGrossInr: 0,
              totalPlatformFeeInr: 0,
              totalNetPayoutInr: 0,
              completedBookingsCount: 0,
              pendingSettlementCount: 0,
            },
            items: [],
          });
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
          res.json({
            summary: {
              totalGrossInr: 0,
              totalPlatformFeeInr: 0,
              totalNetPayoutInr: 0,
              completedBookingsCount: 0,
              pendingSettlementCount: 0,
            },
            items: [],
          });
          return;
        }
        filter.agencyId = agency._id;
      }

      const bookings = await BookingModel.find(filter)
        .select('bookingCode status serviceName serviceRateInr platformFeeInr totalAmountInr scheduledStart updatedAt')
        .sort({ updatedAt: -1 })
        .lean();

      let totalGrossInr = 0;
      let totalPlatformFeeInr = 0;
      let totalNetPayoutInr = 0;
      let completedBookingsCount = 0;
      let pendingSettlementCount = 0;

      const items = bookings.map((b) => {
        totalGrossInr += b.totalAmountInr;
        totalPlatformFeeInr += b.platformFeeInr;
        totalNetPayoutInr += b.serviceRateInr;
        if (b.status === 'COMPLETED') {
          completedBookingsCount += 1;
        } else {
          pendingSettlementCount += 1;
        }
        return {
          bookingId: b._id.toString(),
          bookingCode: b.bookingCode,
          serviceName: b.serviceName,
          bookingStatus: b.status,
          grossAmountInr: b.totalAmountInr,
          platformFeeInr: b.platformFeeInr,
          netPayoutInr: b.serviceRateInr,
          payoutStatus: b.status === 'COMPLETED' ? 'SETTLED' : 'PENDING_COMPLETION',
          scheduledStart: b.scheduledStart.toISOString(),
        };
      });

      res.json({
        summary: {
          totalGrossInr,
          totalPlatformFeeInr,
          totalNetPayoutInr,
          completedBookingsCount,
          pendingSettlementCount,
        },
        items,
      });
    } catch (err) {
      next(err);
    }
  }
);
