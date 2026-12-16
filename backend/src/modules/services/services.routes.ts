import { Router } from 'express';
import type { NextFunction, Request, Response } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import type { ServiceCategoryDTO } from '@carebridge/shared-types';
import { ServiceCategoryModel, type ServiceCategoryDocument } from '../../models';
import { getRedisClient } from '../../config/redis';
import { requireAuth } from '../../common/middleware/auth';
import { ADMIN_ROLES, requireRole } from '../../common/middleware/rbac';
import { validateBody } from '../../common/middleware/validate';
import { conflictError, notFoundError, validationError } from '../../common/errors';
import { logger } from '../../common/logger';
import { recordAuditEvent } from '../audit/audit.service';

const CATEGORIES_CACHE_KEY = 'cb:services:categories';
const CATEGORIES_CACHE_TTL_SECONDS = 300;

function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    void fn(req, res, next).catch(next);
  };
}

function toServiceCategoryDTO(doc: {
  _id: unknown;
  slug: string;
  name: string;
  description: string;
  basePriceInr: number;
  minPriceInr: number;
  maxPriceInr: number;
  isActive: boolean;
}): ServiceCategoryDTO {
  return {
    id: String(doc._id),
    slug: doc.slug,
    name: doc.name,
    description: doc.description,
    basePriceInr: doc.basePriceInr,
    minPriceInr: doc.minPriceInr,
    maxPriceInr: doc.maxPriceInr,
    isActive: doc.isActive,
  };
}

async function invalidateCategoriesCache(): Promise<void> {
  try {
    const redis = getRedisClient();
    await redis.del(CATEGORIES_CACHE_KEY);
  } catch (err) {
    logger.warn({ err }, 'Failed to invalidate service categories Redis cache');
  }
}

const createCategorySchema = z.object({
  slug: z.string().trim().min(2).max(100).toLowerCase(),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(2).max(1000),
  basePriceInr: z.number().min(0),
  minPriceInr: z.number().min(0),
  maxPriceInr: z.number().min(0),
  isActive: z.boolean().optional().default(true),
});

const updateCategorySchema = z.object({
  slug: z.string().trim().min(2).max(100).toLowerCase().optional(),
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().min(2).max(1000).optional(),
  basePriceInr: z.number().min(0).optional(),
  minPriceInr: z.number().min(0).optional(),
  maxPriceInr: z.number().min(0).optional(),
  isActive: z.boolean().optional(),
});

export const servicesRouter = Router();

servicesRouter.get(
  '/categories',
  asyncHandler(async (_req, res) => {
    try {
      const redis = getRedisClient();
      const cached = await redis.get(CATEGORIES_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as ServiceCategoryDTO[];
        res.json({ data: parsed });
        return;
      }
    } catch (err) {
      logger.warn({ err }, 'Redis unavailable for service categories cache read; falling back to MongoDB');
    }

    const categories = await ServiceCategoryModel.find({ isActive: true }).sort({ name: 1 }).lean();
    const dtos = categories.map(toServiceCategoryDTO);

    try {
      const redis = getRedisClient();
      await redis.set(CATEGORIES_CACHE_KEY, JSON.stringify(dtos), 'EX', CATEGORIES_CACHE_TTL_SECONDS);
    } catch (err) {
      logger.warn({ err }, 'Redis unavailable for service categories cache write');
    }

    res.json({ data: dtos });
  }),
);

servicesRouter.get(
  '/categories/:categoryId',
  asyncHandler(async (req, res) => {
    const categoryId = typeof req.params.categoryId === 'string' ? req.params.categoryId : '';
    if (!Types.ObjectId.isValid(categoryId)) {
      throw notFoundError('Service category not found.');
    }

    const category = await ServiceCategoryModel.findById(categoryId).lean();
    if (!category) {
      throw notFoundError('Service category not found.');
    }

    res.json({ data: toServiceCategoryDTO(category) });
  }),
);

servicesRouter.post(
  '/categories',
  requireAuth,
  requireRole(...ADMIN_ROLES),
  validateBody(createCategorySchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createCategorySchema>;

    if (body.minPriceInr > body.maxPriceInr) {
      throw validationError([
        {
          field: 'minPriceInr',
          location: 'body',
          code: 'INVALID_PRICE_RANGE',
          message: 'minPriceInr cannot exceed maxPriceInr.',
        },
      ]);
    }

    const existing = await ServiceCategoryModel.findOne({ slug: body.slug }).lean();
    if (existing) {
      throw conflictError('RESOURCE_CONFLICT', `Service category with slug '${body.slug}' already exists.`);
    }

    const created: ServiceCategoryDocument = await ServiceCategoryModel.create(body);
    await invalidateCategoriesCache();

    await recordAuditEvent({
      actorId: req.auth!.userId,
      actorRole: req.auth!.role,
      action: 'SERVICE_CATEGORY_CREATED',
      resourceType: 'ServiceCategory',
      resourceId: String(created._id),
      correlationId: req.headers['x-request-id'] as string | undefined,
      metadata: { slug: created.slug, name: created.name },
    });

    res.status(201).json({ data: toServiceCategoryDTO(created) });
  }),
);

servicesRouter.patch(
  '/categories/:categoryId',
  requireAuth,
  requireRole(...ADMIN_ROLES),
  validateBody(updateCategorySchema),
  asyncHandler(async (req, res) => {
    const categoryId = typeof req.params.categoryId === 'string' ? req.params.categoryId : '';
    if (!Types.ObjectId.isValid(categoryId)) {
      throw notFoundError('Service category not found.');
    }

    const category = await ServiceCategoryModel.findById(categoryId);
    if (!category) {
      throw notFoundError('Service category not found.');
    }

    const body = req.body as z.infer<typeof updateCategorySchema>;

    if (body.slug && body.slug !== category.slug) {
      const duplicate = await ServiceCategoryModel.findOne({ slug: body.slug }).lean();
      if (duplicate) {
        throw conflictError('RESOURCE_CONFLICT', `Service category with slug '${body.slug}' already exists.`);
      }
      category.slug = body.slug;
    }

    const nextMin = body.minPriceInr ?? category.minPriceInr;
    const nextMax = body.maxPriceInr ?? category.maxPriceInr;
    if (nextMin > nextMax) {
      throw validationError([
        {
          field: 'minPriceInr',
          location: 'body',
          code: 'INVALID_PRICE_RANGE',
          message: 'minPriceInr cannot exceed maxPriceInr.',
        },
      ]);
    }

    if (body.name !== undefined) category.name = body.name;
    if (body.description !== undefined) category.description = body.description;
    if (body.basePriceInr !== undefined) category.basePriceInr = body.basePriceInr;
    if (body.minPriceInr !== undefined) category.minPriceInr = body.minPriceInr;
    if (body.maxPriceInr !== undefined) category.maxPriceInr = body.maxPriceInr;
    if (body.isActive !== undefined) category.isActive = body.isActive;

    await category.save();
    await invalidateCategoriesCache();

    await recordAuditEvent({
      actorId: req.auth!.userId,
      actorRole: req.auth!.role,
      action: 'SERVICE_CATEGORY_UPDATED',
      resourceType: 'ServiceCategory',
      resourceId: String(category._id),
      correlationId: req.headers['x-request-id'] as string | undefined,
      metadata: { updatedFields: Object.keys(body) },
    });

    res.json({ data: toServiceCategoryDTO(category) });
  }),
);
