import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import type { NextFunction, Request, Response } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import {
  AgencyModel,
  NurseProfileModel,
  ServiceCategoryModel,
  UserModel,
  type AgencyDocument,
} from '../../models';
import { requireAuth } from '../../common/middleware/auth';
import { requireRole } from '../../common/middleware/rbac';
import { invalidateMarketplaceCache } from '../../config/redis';
import { validateBody } from '../../common/middleware/validate';
import { conflictError, forbiddenError, notFoundError, validationError } from '../../common/errors';
import { recordAuditEvent } from '../audit/audit.service';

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

async function findAgencyForUser(userId: string): Promise<AgencyDocument> {
  const objectId = new Types.ObjectId(userId);
  const agency = await AgencyModel.findOne({
    $or: [{ ownerUserId: objectId }, { staffUserIds: objectId }],
  });
  if (!agency) {
    throw notFoundError('Agency profile not found.');
  }
  return agency;
}

const updateAgencySchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  registrationNumber: z.string().trim().min(3).max(80).optional(),
  gstin: z.string().trim().max(20).optional(),
  city: z.string().trim().min(2).max(100).optional(),
  state: z.string().trim().min(2).max(100).optional(),
  address: z.string().trim().min(5).max(300).optional(),
  contactPhone: z.string().trim().min(7).max(20).optional(),
  contactEmail: z.string().trim().email().toLowerCase().optional(),
  specialties: z.array(z.string().trim().min(1)).optional(),
  startingRateInr: z.number().min(0).optional(),
  description: z.string().trim().max(2000).optional(),
});

const onboardRosterNurseSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().toLowerCase(),
  phone: z.string().trim().min(7).max(20).optional(),
  registrationNumber: z.string().trim().min(3).max(80),
  councilName: z.string().trim().min(2).max(150),
  specialties: z.array(z.string().trim().min(1)).optional().default([]),
  languages: z.array(z.string().trim().min(1)).optional().default([]),
  yearsExperience: z.number().int().min(0).max(70).optional().default(0),
  city: z.string().trim().min(2).max(100).optional(),
  state: z.string().trim().min(2).max(100).optional(),
  serviceRadiusKm: z.number().min(1).max(200).optional().default(15),
  bio: z.string().trim().max(2000).optional().default(''),
  hourlyRateInr: z.number().min(0).optional().default(500),
  visitRateInr: z.number().min(0).optional().default(800),
});

const updateAgencyServicesSchema = z.object({
  serviceCategoryIds: z.array(z.string().trim().min(1)),
});

export const agenciesRouter = Router();

agenciesRouter.get(
  '/me',
  requireAuth,
  requireRole('AGENCY_OWNER', 'AGENCY_STAFF'),
  asyncHandler(async (req, res) => {
    const agency = await findAgencyForUser(req.auth!.userId);
    const populated = await AgencyModel.findById(agency._id)
      .populate('enabledServiceIds', 'slug name basePriceInr minPriceInr maxPriceInr isActive')
      .lean();

    if (!populated) {
      throw notFoundError('Agency profile not found.');
    }

    res.json({
      data: {
        id: String(populated._id),
        ownerUserId: String(populated.ownerUserId),
        name: populated.name,
        registrationNumber: populated.registrationNumber,
        gstin: populated.gstin,
        verificationStatus: populated.verificationStatus,
        verificationRemarks: populated.verificationRemarks,
        city: populated.city,
        state: populated.state,
        address: populated.address,
        contactPhone: populated.contactPhone,
        contactEmail: populated.contactEmail,
        specialties: populated.specialties,
        description: populated.description,
        enabledServices: populated.enabledServiceIds,
        startingRateInr: populated.startingRateInr,
        ratingAverage: populated.ratingAverage,
        reviewCount: populated.reviewCount,
      },
    });
  }),
);

agenciesRouter.patch(
  '/me',
  requireAuth,
  requireRole('AGENCY_OWNER', 'AGENCY_STAFF'),
  asyncHandler(async (req, res, next) => {
    if (req.body && typeof req.body === 'object' && 'verificationStatus' in req.body) {
      throw forbiddenError(
        'FORBIDDEN_INSUFFICIENT_PERMISSIONS',
        'Agencies cannot modify or self-approve their own verificationStatus.',
      );
    }
    next();
  }),
  validateBody(updateAgencySchema),
  asyncHandler(async (req, res) => {
    const agency = await findAgencyForUser(req.auth!.userId);
    const body = req.body as z.infer<typeof updateAgencySchema>;

    if (body.name !== undefined) agency.name = body.name;
    if (body.registrationNumber !== undefined) agency.registrationNumber = body.registrationNumber;
    if (body.gstin !== undefined) agency.gstin = body.gstin;
    if (body.city !== undefined) agency.city = body.city;
    if (body.state !== undefined) agency.state = body.state;
    if (body.address !== undefined) agency.address = body.address;
    if (body.contactPhone !== undefined) agency.contactPhone = body.contactPhone;
    if (body.contactEmail !== undefined) agency.contactEmail = body.contactEmail;
    if (body.specialties !== undefined) agency.specialties = body.specialties;
    if (body.startingRateInr !== undefined) agency.startingRateInr = body.startingRateInr;

    if (body.description !== undefined) agency.description = body.description;

    // Completing the profile (first time, or after a rejection) submits it for admin review.
    if (
      ['NOT_SUBMITTED', 'REJECTED'].includes(agency.verificationStatus) &&
      !agency.registrationNumber.startsWith('PENDING-') &&
      agency.city !== 'Not specified'
    ) {
      agency.verificationStatus = 'PENDING_REVIEW';
    }

    await agency.save();
    await invalidateMarketplaceCache();

    res.json({
      data: {
        id: String(agency._id),
        name: agency.name,
        registrationNumber: agency.registrationNumber,
        gstin: agency.gstin,
        verificationStatus: agency.verificationStatus,
        city: agency.city,
        state: agency.state,
        address: agency.address,
        contactPhone: agency.contactPhone,
        contactEmail: agency.contactEmail,
        specialties: agency.specialties,
        startingRateInr: agency.startingRateInr,
        description: agency.description,
      },
    });
  }),
);

agenciesRouter.get(
  '/me/nurses',
  requireAuth,
  requireRole('AGENCY_OWNER', 'AGENCY_STAFF'),
  asyncHandler(async (req, res) => {
    const agency = await findAgencyForUser(req.auth!.userId);
    const nurses = await NurseProfileModel.find({ agencyId: agency._id })
      .populate('userId', 'fullName email phone status')
      .lean();

    const data = nurses.map((nurse) => {
      const userObj =
        nurse.userId && typeof nurse.userId === 'object'
          ? (nurse.userId as { _id?: Types.ObjectId; fullName?: string; email?: string; phone?: string; status?: string })
          : {};
      return {
        id: String(nurse._id),
        userId: userObj._id ? String(userObj._id) : String(nurse.userId),
        fullName: userObj.fullName ?? 'Roster Nurse',
        email: userObj.email,
        phone: userObj.phone,
        agencyId: nurse.agencyId ? String(nurse.agencyId) : null,
        isIndependent: nurse.isIndependent,
        registrationNumber: nurse.registrationNumber,
        councilName: nurse.councilName,
        verificationStatus: nurse.verificationStatus,
        specialties: nurse.specialties,
        languages: nurse.languages,
        yearsExperience: nurse.yearsExperience,
        city: nurse.city,
        state: nurse.state,
        hourlyRateInr: nurse.hourlyRateInr,
        visitRateInr: nurse.visitRateInr,
        isAvailable: nurse.isAvailable,
      };
    });

    res.json({ data });
  }),
);

agenciesRouter.post(
  '/me/nurses',
  requireAuth,
  requireRole('AGENCY_OWNER', 'AGENCY_STAFF'),
  validateBody(onboardRosterNurseSchema),
  asyncHandler(async (req, res) => {
    const agency = await findAgencyForUser(req.auth!.userId);
    const body = req.body as z.infer<typeof onboardRosterNurseSchema>;

    let temporaryPassword: string | undefined;
    let nurseUser = await UserModel.findOne({ email: body.email });
    if (nurseUser) {
      const existingProfile = await NurseProfileModel.findOne({ userId: nurseUser._id }).lean();
      if (existingProfile) {
        throw conflictError('RESOURCE_CONFLICT', 'A nurse profile already exists for this email address.');
      }
    } else {
      temporaryPassword = crypto.randomBytes(9).toString('base64url');
      const passwordHash = await bcrypt.hash(temporaryPassword, 12);
      const emailPrefix = body.email.split('@')[0].replace(/[^a-z0-9]/gi, '').slice(0, 16) || 'nurse';
      const username = `${emailPrefix}_${crypto.randomBytes(3).toString('hex')}`.toLowerCase();

      nurseUser = await UserModel.create({
        username,
        email: body.email,
        fullName: body.fullName,
        phone: body.phone,
        passwordHash,
        role: 'INDEPENDENT_NURSE',
        status: 'ACTIVE',
        emailVerified: false,
      });
    }

    const nurseProfile = await NurseProfileModel.create({
      userId: nurseUser._id,
      agencyId: agency._id,
      isIndependent: false,
      registrationNumber: body.registrationNumber,
      councilName: body.councilName,
      verificationStatus: 'PENDING_REVIEW',
      specialties: body.specialties,
      languages: body.languages,
      yearsExperience: body.yearsExperience,
      city: body.city ?? agency.city,
      state: body.state ?? agency.state,
      serviceRadiusKm: body.serviceRadiusKm,
      bio: body.bio,
      hourlyRateInr: body.hourlyRateInr,
      visitRateInr: body.visitRateInr,
      isAvailable: true,
    });

    await recordAuditEvent({
      actorId: req.auth!.userId,
      actorRole: req.auth!.role,
      action: 'AGENCY_NURSE_ONBOARDED',
      resourceType: 'NurseProfile',
      resourceId: String(nurseProfile._id),
      correlationId: req.headers['x-request-id'] as string | undefined,
      metadata: {
        agencyId: String(agency._id),
        nurseUserId: String(nurseUser._id),
      },
    });

    res.status(201).json({
      data: {
        id: String(nurseProfile._id),
        userId: String(nurseUser._id),
        fullName: nurseUser.fullName,
        email: nurseUser.email,
        agencyId: String(agency._id),
        isIndependent: nurseProfile.isIndependent,
        registrationNumber: nurseProfile.registrationNumber,
        councilName: nurseProfile.councilName,
        verificationStatus: nurseProfile.verificationStatus,
        specialties: nurseProfile.specialties,
        languages: nurseProfile.languages,
        yearsExperience: nurseProfile.yearsExperience,
        city: nurseProfile.city,
        state: nurseProfile.state,
        hourlyRateInr: nurseProfile.hourlyRateInr,
        visitRateInr: nurseProfile.visitRateInr,
        isAvailable: nurseProfile.isAvailable,
        ...(temporaryPassword ? { temporaryPassword } : {}),
      },
    });
  }),
);

agenciesRouter.get(
  '/me/services',
  requireAuth,
  requireRole('AGENCY_OWNER', 'AGENCY_STAFF'),
  asyncHandler(async (req, res) => {
    const agency = await findAgencyForUser(req.auth!.userId);
    const populated = await AgencyModel.findById(agency._id)
      .populate('enabledServiceIds', 'slug name description basePriceInr minPriceInr maxPriceInr isActive')
      .lean();

    res.json({
      data: {
        enabledServiceIds: populated?.enabledServiceIds ?? [],
      },
    });
  }),
);

agenciesRouter.put(
  '/me/services',
  requireAuth,
  requireRole('AGENCY_OWNER', 'AGENCY_STAFF'),
  validateBody(updateAgencyServicesSchema),
  asyncHandler(async (req, res) => {
    const agency = await findAgencyForUser(req.auth!.userId);
    const { serviceCategoryIds } = req.body as z.infer<typeof updateAgencyServicesSchema>;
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

    agency.enabledServiceIds = objectIds;
    await agency.save();

    const populated = await AgencyModel.findById(agency._id)
      .populate('enabledServiceIds', 'slug name description basePriceInr minPriceInr maxPriceInr isActive')
      .lean();

    res.json({
      data: {
        enabledServiceIds: populated?.enabledServiceIds ?? [],
      },
    });
  }),
);

agenciesRouter.get(
  '/:agencyId',
  asyncHandler(async (req, res) => {
    const agencyId = typeof req.params.agencyId === 'string' ? req.params.agencyId : '';
    if (!Types.ObjectId.isValid(agencyId)) {
      throw notFoundError('Verified agency profile not found.');
    }

    const agency = await AgencyModel.findOne({
      _id: agencyId,
      verificationStatus: 'VERIFIED',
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
