import path from 'node:path';
import { Router } from 'express';
import type { NextFunction, Request, Response } from 'express';
import { Types } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import {
  AgencyModel,
  DocumentObjectModel,
  NurseProfileModel,
  PatientProfileModel,
  type DocumentEntityType,
} from '../../models';
import {
  createPresignedDownloadUrl,
  createPresignedUploadUrl,
  deleteObject,
  getObjectSize,
} from '../../config/storage';
import { requireAuth } from '../../common/middleware/auth';
import { ADMIN_ROLES } from '../../common/middleware/rbac';
import { validateBody } from '../../common/middleware/validate';
import { conflictError, forbiddenError, notFoundError, validationError } from '../../common/errors';
import { recordAuditEvent } from '../audit/audit.service';

const PRESIGN_EXPIRES_IN_SECONDS = 300;
const MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024;

function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    void fn(req, res, next).catch(next);
  };
}

function sanitizeFileName(rawName: string): string {
  const baseName = path.basename(rawName).trim();
  const cleaned = baseName.replace(/[^a-zA-Z0-9._-]/g, '_');
  return cleaned || 'document';
}

function toDocumentDTO(doc: {
  _id: unknown;
  ownerUserId: unknown;
  ownerRole: string;
  entityType: string;
  entityId: unknown;
  documentType: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  objectKey: string;
  verificationStatus: string;
  reviewedBy?: unknown;
  reviewedAt?: Date | null;
  remarks?: string;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: String(doc._id),
    ownerUserId: String(doc.ownerUserId),
    ownerRole: doc.ownerRole,
    entityType: doc.entityType,
    entityId: String(doc.entityId),
    documentType: doc.documentType,
    fileName: doc.fileName,
    contentType: doc.contentType,
    sizeBytes: doc.sizeBytes,
    objectKey: doc.objectKey,
    verificationStatus: doc.verificationStatus,
    reviewedBy: doc.reviewedBy ? String(doc.reviewedBy) : null,
    reviewedAt: doc.reviewedAt ?? null,
    remarks: doc.remarks,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

async function resolveEntityId(userId: string, entityType: DocumentEntityType): Promise<Types.ObjectId> {
  const userObjId = new Types.ObjectId(userId);
  if (entityType === 'NURSE') {
    const nurse = await NurseProfileModel.findOne({ userId: userObjId }).select('_id').lean();
    if (nurse) return nurse._id as Types.ObjectId;
  } else if (entityType === 'AGENCY') {
    const agency = await AgencyModel.findOne({
      $or: [{ ownerUserId: userObjId }, { staffUserIds: userObjId }],
    })
      .select('_id')
      .lean();
    if (agency) return agency._id as Types.ObjectId;
  } else if (entityType === 'PATIENT') {
    const patient = await PatientProfileModel.findOne({ userId: userObjId }).select('_id').lean();
    if (patient) return patient._id as Types.ObjectId;
  }
  return userObjId;
}

const ALLOWED_DOCUMENT_CONTENT_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

const presignUploadSchema = z.object({
  entityType: z.enum(['NURSE', 'AGENCY', 'PATIENT']),
  documentType: z.string().trim().min(2).max(100),
  fileName: z.string().trim().min(1).max(255),
  contentType: z.enum(ALLOWED_DOCUMENT_CONTENT_TYPES),
  sizeBytes: z.number().int().positive().max(MAX_UPLOAD_SIZE_BYTES),
});

const confirmUploadSchema = z.object({
  entityType: z.enum(['NURSE', 'AGENCY', 'PATIENT']),
  entityId: z.string().trim().optional(),
  documentType: z.string().trim().min(2).max(100),
  fileName: z.string().trim().min(1).max(255),
  contentType: z.enum(ALLOWED_DOCUMENT_CONTENT_TYPES),
  sizeBytes: z.number().int().positive().max(MAX_UPLOAD_SIZE_BYTES),
  objectKey: z.string().trim().min(5).max(500),
});

export const documentsRouter = Router();

documentsRouter.use(requireAuth);

documentsRouter.post(
  '/presign-upload',
  validateBody(presignUploadSchema),
  asyncHandler(async (req, res) => {
    const { fileName, contentType } = req.body as z.infer<typeof presignUploadSchema>;
    const safeFileName = sanitizeFileName(fileName);
    const objectKey = `credentials/${req.auth!.userId}/${uuidv4()}-${safeFileName}`;

    const uploadUrl = await createPresignedUploadUrl(objectKey, contentType, PRESIGN_EXPIRES_IN_SECONDS);

    res.json({
      uploadUrl,
      objectKey,
      expiresIn: PRESIGN_EXPIRES_IN_SECONDS,
    });
  }),
);

documentsRouter.post(
  '/',
  validateBody(confirmUploadSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof confirmUploadSchema>;
    const expectedPrefix = `credentials/${req.auth!.userId}/`;
    if (!body.objectKey.startsWith(expectedPrefix)) {
      throw forbiddenError(
        'FORBIDDEN_INSUFFICIENT_PERMISSIONS',
        'Object key does not belong to the authenticated user.',
      );
    }

    const existing = await DocumentObjectModel.findOne({ objectKey: body.objectKey }).lean();
    if (existing) {
      throw conflictError('RESOURCE_CONFLICT', 'A document with this objectKey already exists.');
    }

    // The declared size can be anything, so measure the file that actually arrived.
    const storedBytes = await getObjectSize(body.objectKey);
    if (storedBytes === null || storedBytes > MAX_UPLOAD_SIZE_BYTES) {
      if (storedBytes !== null) await deleteObject(body.objectKey);
      throw validationError([
        {
          field: 'objectKey',
          location: 'body',
          code: 'VALIDATION_ERROR',
          message: storedBytes === null ? 'No file was uploaded for this objectKey.' : 'The file is larger than 10 MB.',
        },
      ]);
    }

    let resolvedEntityId: Types.ObjectId;
    if (body.entityId) {
      if (!Types.ObjectId.isValid(body.entityId)) {
        throw validationError([
          {
            field: 'entityId',
            location: 'body',
            code: 'INVALID_ENTITY_ID',
            message: 'entityId must be a valid ObjectId.',
          },
        ]);
      }
      resolvedEntityId = new Types.ObjectId(body.entityId);
    } else {
      resolvedEntityId = await resolveEntityId(req.auth!.userId, body.entityType);
    }

    const created = await DocumentObjectModel.create({
      ownerUserId: new Types.ObjectId(req.auth!.userId),
      ownerRole: req.auth!.role,
      entityType: body.entityType,
      entityId: resolvedEntityId,
      documentType: body.documentType,
      fileName: sanitizeFileName(body.fileName),
      contentType: body.contentType,
      sizeBytes: storedBytes,
      objectKey: body.objectKey,
      verificationStatus: 'PENDING_REVIEW',
    });

    // Uploading a credential puts the uploader's own profile into the admin review queue.
    const awaitingSubmission = { verificationStatus: { $in: ['NOT_SUBMITTED', 'REJECTED'] } };
    const submit = { $set: { verificationStatus: 'PENDING_REVIEW' } };
    if (created.entityType === 'NURSE') {
      await NurseProfileModel.updateOne({ userId: created.ownerUserId, ...awaitingSubmission }, submit);
    } else if (created.entityType === 'AGENCY') {
      await AgencyModel.updateOne(
        {
          $or: [{ ownerUserId: created.ownerUserId }, { staffUserIds: created.ownerUserId }],
          verificationStatus: awaitingSubmission.verificationStatus,
        },
        submit,
      );
    }

    await recordAuditEvent({
      actorId: req.auth!.userId,
      actorRole: req.auth!.role,
      action: 'DOCUMENT_UPLOAD_CONFIRMED',
      resourceType: 'DocumentObject',
      resourceId: String(created._id),
      correlationId: req.headers['x-request-id'] as string | undefined,
      metadata: {
        entityType: created.entityType,
        documentType: created.documentType,
        objectKey: created.objectKey,
      },
    });

    res.status(201).json({ data: toDocumentDTO(created) });
  }),
);

documentsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const isAdmin = ADMIN_ROLES.includes(req.auth!.role);
    const filter: Record<string, unknown> = {};

    if (!isAdmin) {
      filter.ownerUserId = new Types.ObjectId(req.auth!.userId);
    }

    if (typeof req.query.entityType === 'string' && req.query.entityType.trim()) {
      filter.entityType = req.query.entityType.trim();
    }
    if (typeof req.query.verificationStatus === 'string' && req.query.verificationStatus.trim()) {
      filter.verificationStatus = req.query.verificationStatus.trim();
    }

    const docs = await DocumentObjectModel.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ data: docs.map(toDocumentDTO) });
  }),
);

documentsRouter.get(
  '/:documentId/download-url',
  asyncHandler(async (req, res) => {
    const documentId = typeof req.params.documentId === 'string' ? req.params.documentId : '';
    if (!Types.ObjectId.isValid(documentId)) {
      throw notFoundError('Document not found.');
    }

    const doc = await DocumentObjectModel.findById(documentId).lean();
    if (!doc) {
      throw notFoundError('Document not found.');
    }

    const isOwner = String(doc.ownerUserId) === req.auth!.userId;
    const isAdmin = ADMIN_ROLES.includes(req.auth!.role);

    if (!isOwner && !isAdmin) {
      throw forbiddenError(
        'FORBIDDEN_INSUFFICIENT_PERMISSIONS',
        'You do not have permission to access this document.',
      );
    }

    const downloadUrl = await createPresignedDownloadUrl(doc.objectKey, PRESIGN_EXPIRES_IN_SECONDS);
    res.json({
      downloadUrl,
      expiresIn: PRESIGN_EXPIRES_IN_SECONDS,
    });
  }),
);
