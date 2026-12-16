import mongoose, { Document, Model, Schema, Types } from 'mongoose';
import { UserRole, VerificationStatus } from '@carebridge/shared-types';
import { USER_ROLES } from './User';
import { VERIFICATION_STATUSES } from './NurseProfile';

export type DocumentEntityType = 'NURSE' | 'AGENCY' | 'PATIENT';

export const DOCUMENT_ENTITY_TYPES: DocumentEntityType[] = ['NURSE', 'AGENCY', 'PATIENT'];

export interface IDocumentObject {
  ownerUserId: Types.ObjectId;
  ownerRole: UserRole;
  entityType: DocumentEntityType;
  entityId: Types.ObjectId;
  documentType: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  objectKey: string;
  verificationStatus: VerificationStatus;
  reviewedBy?: Types.ObjectId | null;
  reviewedAt?: Date | null;
  remarks?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface DocumentObjectDocument extends IDocumentObject, Document {}

const documentObjectSchema = new Schema<DocumentObjectDocument>(
  {
    ownerUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    ownerRole: {
      type: String,
      enum: USER_ROLES,
      required: true,
    },
    entityType: {
      type: String,
      enum: DOCUMENT_ENTITY_TYPES,
      required: true,
    },
    entityId: {
      type: Schema.Types.ObjectId,
      required: true,
    },
    documentType: {
      type: String,
      required: true,
      trim: true,
    },
    fileName: {
      type: String,
      required: true,
      trim: true,
    },
    contentType: {
      type: String,
      required: true,
      trim: true,
    },
    sizeBytes: {
      type: Number,
      required: true,
      min: 0,
    },
    objectKey: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    verificationStatus: {
      type: String,
      enum: VERIFICATION_STATUSES,
      default: 'PENDING_REVIEW',
      required: true,
    },
    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    remarks: {
      type: String,
      trim: true,
    },
  },
  {
    collection: 'documentobjects',
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.__v;
        return ret;
      },
    },
  },
);

documentObjectSchema.index({ entityType: 1, entityId: 1 });
documentObjectSchema.index({ verificationStatus: 1 });

export const DocumentObjectModel: Model<DocumentObjectDocument> =
  mongoose.models.DocumentObject ||
  mongoose.model<DocumentObjectDocument>('DocumentObject', documentObjectSchema);
