import { Router } from 'express';
import type { NextFunction, Request, Response } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { PatientProfileModel, type PatientProfileDocument } from '../../models';
import { requireAuth } from '../../common/middleware/auth';
import { requireRole } from '../../common/middleware/rbac';
import { validateBody } from '../../common/middleware/validate';
import { conflictError, forbiddenError, notFoundError } from '../../common/errors';

function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    void fn(req, res, next).catch(next);
  };
}

function toPatientProfileDTO(doc: PatientProfileDocument | Record<string, unknown>) {
  const plain = typeof (doc as PatientProfileDocument).toJSON === 'function'
    ? (doc as PatientProfileDocument).toJSON()
    : { ...doc };
  const record = plain as Record<string, unknown>;
  return {
    id: String(record._id),
    userId: String(record.userId),
    city: record.city,
    state: record.state,
    addressLine: record.addressLine,
    postalCode: record.postalCode,
    emergencyContactName: record.emergencyContactName,
    emergencyContactPhone: record.emergencyContactPhone,
    bloodGroup: record.bloodGroup,
    allergies: record.allergies ?? [],
    familyMembers: record.familyMembers ?? [],
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

const familyMemberSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  relationship: z.string().trim().min(2).max(60),
  age: z.number().int().min(0).max(150),
  bloodGroup: z.string().trim().max(10).optional(),
  medicalNotes: z.string().trim().max(500).optional(),
});

const createPatientProfileSchema = z.object({
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  addressLine: z.string().trim().min(5).max(300),
  postalCode: z.string().trim().min(4).max(20),
  emergencyContactName: z.string().trim().min(2).max(120),
  emergencyContactPhone: z.string().trim().min(7).max(20),
  bloodGroup: z.string().trim().max(10).optional(),
  allergies: z.array(z.string().trim().min(1)).optional().default([]),
  familyMembers: z.array(familyMemberSchema).optional().default([]),
});

const updatePatientProfileSchema = createPatientProfileSchema.partial();

export const patientsRouter = Router();

patientsRouter.use(requireAuth, requireRole('PATIENT'));

patientsRouter.get(
  '/profiles',
  asyncHandler(async (req, res) => {
    const profiles = await PatientProfileModel.find({ userId: req.auth!.userId }).lean();
    res.json({ data: profiles.map(toPatientProfileDTO) });
  }),
);

patientsRouter.post(
  '/profiles',
  validateBody(createPatientProfileSchema),
  asyncHandler(async (req, res) => {
    const existing = await PatientProfileModel.findOne({ userId: req.auth!.userId }).lean();
    if (existing) {
      throw conflictError('RESOURCE_CONFLICT', 'A patient profile already exists for this account.');
    }

    const body = req.body as z.infer<typeof createPatientProfileSchema>;
    const created = await PatientProfileModel.create({
      ...body,
      userId: new Types.ObjectId(req.auth!.userId),
    });

    res.status(201).json({ data: toPatientProfileDTO(created) });
  }),
);

patientsRouter.patch(
  '/profiles/:profileId',
  validateBody(updatePatientProfileSchema),
  asyncHandler(async (req, res) => {
    const profileId = typeof req.params.profileId === 'string' ? req.params.profileId : '';
    if (!Types.ObjectId.isValid(profileId)) {
      throw notFoundError('Patient profile not found.');
    }

    const profile = await PatientProfileModel.findById(profileId);
    if (!profile) {
      throw notFoundError('Patient profile not found.');
    }

    if (String(profile.userId) !== req.auth!.userId) {
      throw forbiddenError('FORBIDDEN_INSUFFICIENT_PERMISSIONS', 'You can only update your own patient profile.');
    }

    const body = req.body as z.infer<typeof updatePatientProfileSchema>;
    if (body.city !== undefined) profile.city = body.city;
    if (body.state !== undefined) profile.state = body.state;
    if (body.addressLine !== undefined) profile.addressLine = body.addressLine;
    if (body.postalCode !== undefined) profile.postalCode = body.postalCode;
    if (body.emergencyContactName !== undefined) profile.emergencyContactName = body.emergencyContactName;
    if (body.emergencyContactPhone !== undefined) profile.emergencyContactPhone = body.emergencyContactPhone;
    if (body.bloodGroup !== undefined) profile.bloodGroup = body.bloodGroup;
    if (body.allergies !== undefined) profile.allergies = body.allergies;
    if (body.familyMembers !== undefined) profile.familyMembers = body.familyMembers;

    await profile.save();
    res.json({ data: toPatientProfileDTO(profile) });
  }),
);
