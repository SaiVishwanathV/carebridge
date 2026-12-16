import { Router } from 'express';
import type { NextFunction, Request, Response } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { NurseProfileModel, ServiceCategoryModel } from '../../models';
import { requireAuth } from '../../common/middleware/auth';
import { requireRole } from '../../common/middleware/rbac';
import { invalidateMarketplaceCache } from '../../config/redis';
import { validateBody } from '../../common/middleware/validate';
import { forbiddenError, notFoundError, validationError } from '../../common/errors';

function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    void fn(req, res, next).catch(next);
  };
}

function maskLicenseNumber(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length <= 4) return '****';
  return `${'*'.repeat(Math.max(4, trimmed.length - 4))}${trimmed.slice(-4)}`;
}

function extractDisplayName(userId: unknown): string {
  if (userId && typeof userId === 'object' && 'fullName' in userId) {
    const fullName = (userId as { fullName?: string }).fullName;
    if (typeof fullName === 'string' && fullName.trim()) {
      return fullName.trim();
    }
  }
  return 'Verified Nurse';
}

const updateNurseProfileSchema = z.object({
  registrationNumber: z.string().trim().min(3).max(80).optional(),
  councilName: z.string().trim().min(2).max(150).optional(),
  specialties: z.array(z.string().trim().min(1)).optional(),
  languages: z.array(z.string().trim().min(1)).optional(),
  yearsExperience: z.number().int().min(0).max(70).optional(),
  city: z.string().trim().min(2).max(100).optional(),
  state: z.string().trim().min(2).max(100).optional(),
  serviceRadiusKm: z.number().min(1).max(200).optional(),
  bio: z.string().trim().max(2000).optional(),
  hourlyRateInr: z.number().min(0).optional(),
  visitRateInr: z.number().min(0).optional(),
  isAvailable: z.boolean().optional(),
});

const updateServicesSchema = z.object({
  serviceCategoryIds: z.array(z.string().trim().min(1)),
});

const availabilitySlotSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  startTime: z.string().trim().regex(/^\d{2}:\d{2}$/, 'startTime must be in HH:MM format'),
  endTime: z.string().trim().regex(/^\d{2}:\d{2}$/, 'endTime must be in HH:MM format'),
  isActive: z.boolean().default(true),
});

const updateAvailabilitySchema = z.object({
  isAvailable: z.boolean().optional(),
  availabilitySlots: z.array(availabilitySlotSchema),
});

export const nursesRouter = Router();

nursesRouter.get(
  '/me',
  requireAuth,
  requireRole('INDEPENDENT_NURSE'),
  asyncHandler(async (req, res) => {
    const nurse = await NurseProfileModel.findOne({ userId: req.auth!.userId })
      .populate('enabledServiceIds', 'slug name basePriceInr minPriceInr maxPriceInr isActive')
      .lean();

    if (!nurse) {
      throw notFoundError('Nurse profile not found.');
    }

    res.json({
      data: {
        id: String(nurse._id),
        userId: String(nurse.userId),
        agencyId: nurse.agencyId ? String(nurse.agencyId) : null,
        isIndependent: nurse.isIndependent,
        registrationNumber: nurse.registrationNumber,
        councilName: nurse.councilName,
        verificationStatus: nurse.verificationStatus,
        verificationRemarks: nurse.verificationRemarks,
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
        availabilitySlots: nurse.availabilitySlots,
        ratingAverage: nurse.ratingAverage,
        reviewCount: nurse.reviewCount,
        isAvailable: nurse.isAvailable,
      },
    });
  }),
);

nursesRouter.patch(
  '/me',
  requireAuth,
  requireRole('INDEPENDENT_NURSE'),
  asyncHandler(async (req, res, next) => {
    if (req.body && typeof req.body === 'object' && 'verificationStatus' in req.body) {
      throw forbiddenError(
        'FORBIDDEN_INSUFFICIENT_PERMISSIONS',
        'Nurses cannot modify or self-approve their own verificationStatus.',
      );
    }
    next();
  }),
  validateBody(updateNurseProfileSchema),
  asyncHandler(async (req, res) => {
    const nurse = await NurseProfileModel.findOne({ userId: req.auth!.userId });
    if (!nurse) {
      throw notFoundError('Nurse profile not found.');
    }

    const body = req.body as z.infer<typeof updateNurseProfileSchema>;
    if (body.registrationNumber !== undefined) nurse.registrationNumber = body.registrationNumber;
    if (body.councilName !== undefined) nurse.councilName = body.councilName;
    if (body.specialties !== undefined) nurse.specialties = body.specialties;
    if (body.languages !== undefined) nurse.languages = body.languages;
    if (body.yearsExperience !== undefined) nurse.yearsExperience = body.yearsExperience;
    if (body.city !== undefined) nurse.city = body.city;
    if (body.state !== undefined) nurse.state = body.state;
    if (body.serviceRadiusKm !== undefined) nurse.serviceRadiusKm = body.serviceRadiusKm;
    if (body.bio !== undefined) nurse.bio = body.bio;
    if (body.hourlyRateInr !== undefined) nurse.hourlyRateInr = body.hourlyRateInr;
    if (body.visitRateInr !== undefined) nurse.visitRateInr = body.visitRateInr;
    if (body.isAvailable !== undefined) nurse.isAvailable = body.isAvailable;

    await nurse.save();
    await invalidateMarketplaceCache();

    res.json({
      data: {
        id: String(nurse._id),
        userId: String(nurse.userId),
        registrationNumber: nurse.registrationNumber,
        councilName: nurse.councilName,
        verificationStatus: nurse.verificationStatus,
        specialties: nurse.specialties,
        languages: nurse.languages,
        yearsExperience: nurse.yearsExperience,
        city: nurse.city,
        state: nurse.state,
        serviceRadiusKm: nurse.serviceRadiusKm,
        bio: nurse.bio,
        hourlyRateInr: nurse.hourlyRateInr,
        visitRateInr: nurse.visitRateInr,
        isAvailable: nurse.isAvailable,
      },
    });
  }),
);

nursesRouter.get(
  '/me/services',
  requireAuth,
  requireRole('INDEPENDENT_NURSE'),
  asyncHandler(async (req, res) => {
    const nurse = await NurseProfileModel.findOne({ userId: req.auth!.userId })
      .populate('enabledServiceIds', 'slug name description basePriceInr minPriceInr maxPriceInr isActive')
      .lean();

    if (!nurse) {
      throw notFoundError('Nurse profile not found.');
    }

    res.json({
      data: {
        enabledServiceIds: nurse.enabledServiceIds,
      },
    });
  }),
);

nursesRouter.put(
  '/me/services',
  requireAuth,
  requireRole('INDEPENDENT_NURSE'),
  validateBody(updateServicesSchema),
  asyncHandler(async (req, res) => {
    const nurse = await NurseProfileModel.findOne({ userId: req.auth!.userId });
    if (!nurse) {
      throw notFoundError('Nurse profile not found.');
    }

    const { serviceCategoryIds } = req.body as z.infer<typeof updateServicesSchema>;
    const uniqueIds = Array.from(new Set(serviceCategoryIds));

    for (const id of uniqueIds) {
      if (!Types.ObjectId.isValid(id)) {
        throw validationError([
          {
            field: 'serviceCategoryIds',
            location: 'body',
            code: 'INVALID_SERVICE_CATEGORY_ID',
            message: `Invalid service category ID: ${id}`,
          },
        ]);
      }
    }

    const objectIds = uniqueIds.map((id) => new Types.ObjectId(id));
    const foundCount = await ServiceCategoryModel.countDocuments({
      _id: { $in: objectIds },
      isActive: true,
    });

    if (foundCount !== objectIds.length) {
      throw validationError([
        {
          field: 'serviceCategoryIds',
          location: 'body',
          code: 'SERVICE_CATEGORY_NOT_FOUND',
          message: 'One or more service categories were not found or are inactive.',
        },
      ]);
    }

    nurse.enabledServiceIds = objectIds;
    await nurse.save();
    await invalidateMarketplaceCache();

    const populated = await NurseProfileModel.findById(nurse._id)
      .populate('enabledServiceIds', 'slug name description basePriceInr minPriceInr maxPriceInr isActive')
      .lean();

    res.json({
      data: {
        enabledServiceIds: populated?.enabledServiceIds ?? [],
      },
    });
  }),
);

nursesRouter.get(
  '/me/availability',
  requireAuth,
  requireRole('INDEPENDENT_NURSE'),
  asyncHandler(async (req, res) => {
    const nurse = await NurseProfileModel.findOne({ userId: req.auth!.userId }).lean();
    if (!nurse) {
      throw notFoundError('Nurse profile not found.');
    }

    res.json({
      data: {
        isAvailable: nurse.isAvailable,
        availabilitySlots: nurse.availabilitySlots,
      },
    });
  }),
);

nursesRouter.put(
  '/me/availability',
  requireAuth,
  requireRole('INDEPENDENT_NURSE'),
  validateBody(updateAvailabilitySchema),
  asyncHandler(async (req, res) => {
    const nurse = await NurseProfileModel.findOne({ userId: req.auth!.userId });
    if (!nurse) {
      throw notFoundError('Nurse profile not found.');
    }

    const { isAvailable, availabilitySlots } = req.body as z.infer<typeof updateAvailabilitySchema>;
    if (isAvailable !== undefined) {
      nurse.isAvailable = isAvailable;
    }
    nurse.availabilitySlots = availabilitySlots;
    await nurse.save();
    await invalidateMarketplaceCache();

    res.json({
      data: {
        isAvailable: nurse.isAvailable,
        availabilitySlots: nurse.availabilitySlots,
      },
    });
  }),
);

nursesRouter.get(
  '/:nurseId',
  asyncHandler(async (req, res) => {
    const nurseId = typeof req.params.nurseId === 'string' ? req.params.nurseId : '';
    if (!Types.ObjectId.isValid(nurseId)) {
      throw notFoundError('Verified nurse profile not found.');
    }

    const nurse = await NurseProfileModel.findOne({
      _id: nurseId,
      verificationStatus: 'VERIFIED',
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
        displayName: extractDisplayName(nurse.userId),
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
