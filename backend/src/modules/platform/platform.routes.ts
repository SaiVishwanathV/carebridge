import { Router } from 'express';
import type { NextFunction, Request, Response } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import type {
  PlatformProviderSummary,
  PaginatedResponse,
  PaginationMeta,
} from '@carebridge/shared-types';
import { AgencyModel, NurseProfileModel } from '../../models';
import { getRedisClient } from '../../config/redis';
import { validateQuery } from '../../common/middleware/validate';
import { notFoundError, validationError } from '../../common/errors';
import { logger } from '../../common/logger';
import { unavailableUserIds } from '../../common/unavailableUsers';

const PLATFORM_CACHE_TTL_SECONDS = 120;

function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    void fn(req, res, next).catch(next);
  };
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function maskLicenseNumber(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length <= 4) return '****';
  return `${'*'.repeat(Math.max(4, trimmed.length - 4))}${trimmed.slice(-4)}`;
}

interface PopulatedUserRef {
  _id: Types.ObjectId;
  fullName?: string;
}

function extractNurseDisplayName(userId: unknown): string {
  if (userId && typeof userId === 'object' && 'fullName' in userId) {
    const fullName = (userId as PopulatedUserRef).fullName;
    if (typeof fullName === 'string' && fullName.trim()) {
      return fullName.trim();
    }
  }
  return 'Verified Nurse';
}

function toNurseSummary(nurse: {
  _id: unknown;
  userId: unknown;
  city: string;
  state: string;
  verificationStatus: PlatformProviderSummary['verificationStatus'];
  registrationNumber: string;
  specialties: string[];
  yearsExperience: number;
  ratingAverage: number;
  reviewCount: number;
  visitRateInr: number;
  hourlyRateInr: number;
  isAvailable: boolean;
}): PlatformProviderSummary {
  return {
    id: String(nurse._id),
    providerType: 'INDEPENDENT_NURSE',
    displayName: extractNurseDisplayName(nurse.userId),
    city: nurse.city,
    state: nurse.state,
    verificationStatus: nurse.verificationStatus,
    licenseNumberMasked: maskLicenseNumber(nurse.registrationNumber),
    specialties: nurse.specialties,
    yearsExperience: nurse.yearsExperience,
    ratingAverage: nurse.ratingAverage,
    reviewCount: nurse.reviewCount,
    startingRateInr: Math.min(nurse.visitRateInr, nurse.hourlyRateInr),
    availabilityLabel: nurse.isAvailable ? 'Available for visits' : 'Currently booked',
  };
}

function toAgencySummary(agency: {
  _id: unknown;
  name: string;
  city: string;
  state: string;
  verificationStatus: PlatformProviderSummary['verificationStatus'];
  registrationNumber: string;
  specialties: string[];
  ratingAverage: number;
  reviewCount: number;
  startingRateInr: number;
}): PlatformProviderSummary {
  return {
    id: String(agency._id),
    providerType: 'AGENCY',
    displayName: agency.name,
    city: agency.city,
    state: agency.state,
    verificationStatus: agency.verificationStatus,
    licenseNumberMasked: maskLicenseNumber(agency.registrationNumber),
    specialties: agency.specialties,
    yearsExperience: 0,
    ratingAverage: agency.ratingAverage,
    reviewCount: agency.reviewCount,
    startingRateInr: agency.startingRateInr,
    availabilityLabel: 'Agency Care Team',
  };
}

const providersQuerySchema = z.object({
  city: z.string().trim().optional(),
  specialty: z.string().trim().optional(),
  providerType: z.enum(['INDEPENDENT_NURSE', 'AGENCY']).optional(),
  q: z.string().trim().optional(),
  serviceCategoryId: z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid serviceCategoryId').optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export const platformRouter = Router();

platformRouter.get(
  '/providers',
  validateQuery(providersQuerySchema),
  asyncHandler(async (req, res) => {
    const { city, specialty, providerType, q, serviceCategoryId, page, limit } = req.query as unknown as z.infer<
      typeof providersQuerySchema
    >;

    const isDefaultQuery = !city && !specialty && !providerType && !q && !serviceCategoryId;
    const cacheKey = `cb:platform:providers:default:p${page}:l${limit}`;

    if (isDefaultQuery) {
      try {
        const redis = getRedisClient();
        const cached = await redis.get(cacheKey);
        if (cached) {
          const parsed = JSON.parse(cached) as PaginatedResponse<PlatformProviderSummary>;
          res.json(parsed);
          return;
        }
      } catch (err) {
        logger.warn({ err }, 'Redis unavailable for platform providers cache read; falling back to MongoDB');
      }
    }

    const baseFilter: Record<string, unknown> = { verificationStatus: 'VERIFIED' };
    if (city) {
      baseFilter.city = { $regex: escapeRegex(city), $options: 'i' };
    }
    if (specialty) {
      baseFilter.specialties = { $regex: escapeRegex(specialty), $options: 'i' };
    }

    if (serviceCategoryId) {
      baseFilter.enabledServiceIds = new Types.ObjectId(serviceCategoryId);
    }

    const hidden = await unavailableUserIds();
    const summaries: PlatformProviderSummary[] = [];

    if (!providerType || providerType === 'INDEPENDENT_NURSE') {
      const nurseFilter: Record<string, unknown> = {
        ...baseFilter,
        isIndependent: true,
        userId: { $nin: hidden },
      };
      const nurses = await NurseProfileModel.find(nurseFilter)
        .populate('userId', 'fullName')
        .lean();
      for (const nurse of nurses) {
        const summary = toNurseSummary(nurse);
        if (q) {
          const qLower = q.toLowerCase();
          const matchesText =
            summary.displayName.toLowerCase().includes(qLower) ||
            summary.city.toLowerCase().includes(qLower) ||
            summary.state.toLowerCase().includes(qLower) ||
            summary.specialties.some((s) => s.toLowerCase().includes(qLower)) ||
            (nurse.bio ?? '').toLowerCase().includes(qLower);
          if (!matchesText) continue;
        }
        summaries.push(summary);
      }
    }

    if (!providerType || providerType === 'AGENCY') {
      const agencyFilter: Record<string, unknown> = { ...baseFilter, ownerUserId: { $nin: hidden } };
      if (q) {
        const regex = { $regex: escapeRegex(q), $options: 'i' };
        agencyFilter.$or = [{ name: regex }, { city: regex }, { state: regex }, { specialties: regex }];
      }
      const agencies = await AgencyModel.find(agencyFilter).lean();
      for (const agency of agencies) {
        summaries.push(toAgencySummary(agency));
      }
    }

    summaries.sort((a, b) => {
      if (b.ratingAverage !== a.ratingAverage) return b.ratingAverage - a.ratingAverage;
      return b.reviewCount - a.reviewCount;
    });

    const total = summaries.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const startIndex = (page - 1) * limit;
    const paginated = summaries.slice(startIndex, startIndex + limit);

    const meta: PaginationMeta = {
      page,
      limit,
      total,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    };

    const responseBody: PaginatedResponse<PlatformProviderSummary> = {
      data: paginated,
      meta,
    };

    if (isDefaultQuery) {
      try {
        const redis = getRedisClient();
        await redis.set(cacheKey, JSON.stringify(responseBody), 'EX', PLATFORM_CACHE_TTL_SECONDS);
      } catch (err) {
        logger.warn({ err }, 'Redis unavailable for platform providers cache write');
      }
    }

    res.json(responseBody);
  }),
);

platformRouter.get(
  '/compare',
  asyncHandler(async (req, res) => {
    const rawIds = typeof req.query.ids === 'string' ? req.query.ids : '';
    const requestedIds = rawIds
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean);

    if (requestedIds.length === 0) {
      throw validationError([
        {
          field: 'ids',
          location: 'query',
          code: 'MISSING_PROVIDER_IDS',
          message: 'Provide 1 to 3 comma-separated provider IDs via ?ids=id1,id2.',
        },
      ]);
    }

    const limitedIds = requestedIds.slice(0, 3);
    const validObjectIds = limitedIds
      .filter((id) => Types.ObjectId.isValid(id))
      .map((id) => new Types.ObjectId(id));

    if (validObjectIds.length === 0) {
      res.json({ data: [] });
      return;
    }

    const hidden = await unavailableUserIds();
    const [nurses, agencies] = await Promise.all([
      NurseProfileModel.find({
        _id: { $in: validObjectIds },
        verificationStatus: 'VERIFIED',
        isIndependent: true,
        userId: { $nin: hidden },
      })
        .populate('userId', 'fullName')
        .lean(),
      AgencyModel.find({
        _id: { $in: validObjectIds },
        verificationStatus: 'VERIFIED',
        ownerUserId: { $nin: hidden },
      }).lean(),
    ]);

    const byId = new Map<string, PlatformProviderSummary>();
    for (const nurse of nurses) {
      byId.set(String(nurse._id), toNurseSummary(nurse));
    }
    for (const agency of agencies) {
      byId.set(String(agency._id), toAgencySummary(agency));
    }

    const ordered = limitedIds
      .map((id) => byId.get(id))
      .filter((item): item is PlatformProviderSummary => Boolean(item));

    res.json({ data: ordered });
  }),
);

platformRouter.get(
  '/nurses/:nurseId',
  asyncHandler(async (req, res) => {
    const nurseId = typeof req.params.nurseId === 'string' ? req.params.nurseId : '';
    if (!Types.ObjectId.isValid(nurseId)) {
      throw notFoundError('Verified nurse profile not found.');
    }

    const nurse = await NurseProfileModel.findOne({
      _id: nurseId,
      verificationStatus: 'VERIFIED',
      userId: { $nin: await unavailableUserIds() },
    })
      .populate('userId', 'fullName')
      .populate('enabledServiceIds', 'slug name description basePriceInr minPriceInr maxPriceInr isActive')
      .lean();

    if (!nurse) {
      throw notFoundError('Verified nurse profile not found.');
    }

    res.json({
      data: {
        id: String(nurse._id),
        providerType: 'INDEPENDENT_NURSE',
        displayName: extractNurseDisplayName(nurse.userId),
        isIndependent: nurse.isIndependent,
        agencyId: nurse.agencyId ? String(nurse.agencyId) : null,
        verificationStatus: nurse.verificationStatus,
        licenseNumberMasked: maskLicenseNumber(nurse.registrationNumber),
        councilName: nurse.councilName,
        specialties: nurse.specialties,
        languages: nurse.languages,
        yearsExperience: nurse.yearsExperience,
        city: nurse.city,
        state: nurse.state,
        serviceRadiusKm: nurse.serviceRadiusKm,
        bio: nurse.bio,
        hourlyRateInr: nurse.hourlyRateInr,
        visitRateInr: nurse.visitRateInr,
        enabledServices: nurse.enabledServiceIds,
        availabilitySlots: nurse.availabilitySlots.filter((slot) => slot.isActive),
        ratingAverage: nurse.ratingAverage,
        reviewCount: nurse.reviewCount,
        isAvailable: nurse.isAvailable,
      },
    });
  }),
);

platformRouter.get(
  '/agencies/:agencyId',
  asyncHandler(async (req, res) => {
    const agencyId = typeof req.params.agencyId === 'string' ? req.params.agencyId : '';
    if (!Types.ObjectId.isValid(agencyId)) {
      throw notFoundError('Verified agency profile not found.');
    }

    const agency = await AgencyModel.findOne({
      _id: agencyId,
      verificationStatus: 'VERIFIED',
      ownerUserId: { $nin: await unavailableUserIds() },
    })
      .populate('enabledServiceIds', 'slug name description basePriceInr minPriceInr maxPriceInr isActive')
      .lean();

    if (!agency) {
      throw notFoundError('Verified agency profile not found.');
    }

    const verifiedRosterCount = await NurseProfileModel.countDocuments({
      agencyId: agency._id,
      verificationStatus: 'VERIFIED',
    });

    res.json({
      data: {
        id: String(agency._id),
        providerType: 'AGENCY',
        displayName: agency.name,
        verificationStatus: agency.verificationStatus,
        licenseNumberMasked: maskLicenseNumber(agency.registrationNumber),
        city: agency.city,
        state: agency.state,
        address: agency.address,
        specialties: agency.specialties,
        enabledServices: agency.enabledServiceIds,
        startingRateInr: agency.startingRateInr,
        ratingAverage: agency.ratingAverage,
        reviewCount: agency.reviewCount,
        verifiedRosterCount,
      },
    });
  }),
);
