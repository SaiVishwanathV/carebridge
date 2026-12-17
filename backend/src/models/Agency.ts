import mongoose, { Document, Model, Schema, Types } from 'mongoose';
import { VerificationStatus } from '@carebridge/shared-types';
import { VERIFICATION_STATUSES } from './NurseProfile';

export interface IAgency {
  ownerUserId: Types.ObjectId;
  name: string;
  registrationNumber: string;
  gstin?: string;
  verificationStatus: VerificationStatus;
  verificationRemarks?: string;
  description?: string;
  city: string;
  state: string;
  address: string;
  contactPhone: string;
  contactEmail: string;
  specialties: string[];
  enabledServiceIds: Types.ObjectId[];
  staffUserIds: Types.ObjectId[];
  startingRateInr: number;
  ratingAverage: number;
  reviewCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface AgencyDocument extends IAgency, Document {}

const agencySchema = new Schema<AgencyDocument>(
  {
    ownerUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    registrationNumber: {
      type: String,
      required: true,
      trim: true,
    },
    gstin: {
      type: String,
      trim: true,
    },
    verificationStatus: {
      type: String,
      enum: VERIFICATION_STATUSES,
      default: 'PENDING_REVIEW',
      required: true,
    },
    verificationRemarks: {
      type: String,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    city: {
      type: String,
      required: true,
      trim: true,
    },
    state: {
      type: String,
      required: true,
      trim: true,
    },
    address: {
      type: String,
      required: true,
      trim: true,
    },
    contactPhone: {
      type: String,
      required: true,
      trim: true,
    },
    contactEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    specialties: {
      type: [String],
      default: [],
    },
    enabledServiceIds: {
      type: [Schema.Types.ObjectId],
      ref: 'ServiceCategory',
      default: [],
    },
    staffUserIds: {
      type: [Schema.Types.ObjectId],
      ref: 'User',
      default: [],
    },
    startingRateInr: {
      type: Number,
      required: true,
      min: 0,
    },
    ratingAverage: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
      required: true,
    },
    reviewCount: {
      type: Number,
      default: 0,
      min: 0,
      required: true,
    },
  },
  {
    collection: 'agencies',
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.__v;
        return ret;
      },
    },
  },
);

agencySchema.index({ city: 1, verificationStatus: 1 });
agencySchema.index({ registrationNumber: 1 });

export const AgencyModel: Model<AgencyDocument> =
  mongoose.models.Agency || mongoose.model<AgencyDocument>('Agency', agencySchema);
