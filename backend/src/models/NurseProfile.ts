import mongoose, { Document, Model, Schema, Types } from 'mongoose';
import { VerificationStatus } from '@carebridge/shared-types';

export const VERIFICATION_STATUSES: VerificationStatus[] = [
  'NOT_SUBMITTED',
  'PENDING_REVIEW',
  'VERIFIED',
  'REJECTED',
];

export interface IAvailabilitySlot {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  isActive: boolean;
}

export interface INurseProfile {
  userId: Types.ObjectId;
  agencyId?: Types.ObjectId | null;
  isIndependent: boolean;
  registrationNumber: string;
  councilName: string;
  verificationStatus: VerificationStatus;
  verificationRemarks?: string;
  specialties: string[];
  languages: string[];
  yearsExperience: number;
  city: string;
  state: string;
  serviceRadiusKm: number;
  bio: string;
  hourlyRateInr: number;
  visitRateInr: number;
  enabledServiceIds: Types.ObjectId[];
  availabilitySlots: IAvailabilitySlot[];
  ratingAverage: number;
  reviewCount: number;
  isAvailable: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface NurseProfileDocument extends INurseProfile, Document {}

const availabilitySlotSchema = new Schema<IAvailabilitySlot>(
  {
    dayOfWeek: {
      type: Number,
      required: true,
      min: 0,
      max: 6,
    },
    startTime: {
      type: String,
      required: true,
      trim: true,
    },
    endTime: {
      type: String,
      required: true,
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      required: true,
    },
  },
  { _id: false },
);

const nurseProfileSchema = new Schema<NurseProfileDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    agencyId: {
      type: Schema.Types.ObjectId,
      ref: 'Agency',
      default: null,
    },
    isIndependent: {
      type: Boolean,
      required: true,
      default: true,
    },
    registrationNumber: {
      type: String,
      required: true,
      trim: true,
    },
    councilName: {
      type: String,
      required: true,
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
    specialties: {
      type: [String],
      default: [],
    },
    languages: {
      type: [String],
      default: [],
    },
    yearsExperience: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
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
    serviceRadiusKm: {
      type: Number,
      default: 15,
      min: 1,
      required: true,
    },
    bio: {
      type: String,
      default: '',
      trim: true,
    },
    hourlyRateInr: {
      type: Number,
      required: true,
      min: 0,
    },
    visitRateInr: {
      type: Number,
      required: true,
      min: 0,
    },
    enabledServiceIds: {
      type: [Schema.Types.ObjectId],
      ref: 'ServiceCategory',
      default: [],
    },
    availabilitySlots: {
      type: [availabilitySlotSchema],
      default: [],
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
    isAvailable: {
      type: Boolean,
      default: true,
      required: true,
    },
  },
  {
    collection: 'nurseprofiles',
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.__v;
        return ret;
      },
    },
  },
);

nurseProfileSchema.index({ city: 1, verificationStatus: 1, isAvailable: 1 });
nurseProfileSchema.index({ agencyId: 1 });
nurseProfileSchema.index({ specialties: 1 });

export const NurseProfileModel: Model<NurseProfileDocument> =
  mongoose.models.NurseProfile ||
  mongoose.model<NurseProfileDocument>('NurseProfile', nurseProfileSchema);
