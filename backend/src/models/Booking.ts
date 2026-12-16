import mongoose, { Document, Model, Schema, Types } from 'mongoose';
import { BookingStatus, PaymentStatus, ProviderType, UserRole } from '@carebridge/shared-types';
import { USER_ROLES } from './User';

export const BOOKING_STATUSES: BookingStatus[] = [
  'REQUESTED',
  'ACCEPTED',
  'ASSIGNED',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
  'REJECTED',
];

export const PROVIDER_TYPES: ProviderType[] = ['INDEPENDENT_NURSE', 'AGENCY'];

export const PAYMENT_STATUSES: PaymentStatus[] = [
  'PENDING',
  'AUTHORIZED',
  'CAPTURED',
  'REFUNDED',
  'FAILED',
];

export interface IBookingTimelineEntry {
  status: BookingStatus;
  timestamp: Date;
  actorRole: UserRole;
  note?: string;
}

export interface IBooking {
  bookingCode: string;
  patientId: Types.ObjectId;
  providerType: ProviderType;
  nurseId?: Types.ObjectId | null;
  agencyId?: Types.ObjectId | null;
  assignedNurseId?: Types.ObjectId | null;
  serviceCategoryId: Types.ObjectId;
  serviceName: string;
  status: BookingStatus;
  scheduledStart: Date;
  durationHours: number;
  city: string;
  addressSummary: string;
  careRecipientName: string;
  clinicalNotes?: string;
  serviceRateInr: number;
  platformFeeInr: number;
  totalAmountInr: number;
  paymentStatus: PaymentStatus;
  idempotencyKey: string;
  timeline: IBookingTimelineEntry[];
  createdAt: Date;
  updatedAt: Date;
}

export interface BookingDocument extends IBooking, Document {}

const timelineEntrySchema = new Schema<IBookingTimelineEntry>(
  {
    status: {
      type: String,
      enum: BOOKING_STATUSES,
      required: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
      required: true,
    },
    actorRole: {
      type: String,
      enum: USER_ROLES,
      required: true,
    },
    note: {
      type: String,
      trim: true,
    },
  },
  { _id: false },
);

const bookingSchema = new Schema<BookingDocument>(
  {
    bookingCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    patientId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    providerType: {
      type: String,
      enum: PROVIDER_TYPES,
      required: true,
    },
    nurseId: {
      type: Schema.Types.ObjectId,
      ref: 'NurseProfile',
      default: null,
    },
    agencyId: {
      type: Schema.Types.ObjectId,
      ref: 'Agency',
      default: null,
    },
    assignedNurseId: {
      type: Schema.Types.ObjectId,
      ref: 'NurseProfile',
      default: null,
    },
    serviceCategoryId: {
      type: Schema.Types.ObjectId,
      ref: 'ServiceCategory',
      required: true,
    },
    serviceName: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: BOOKING_STATUSES,
      default: 'REQUESTED',
      required: true,
    },
    scheduledStart: {
      type: Date,
      required: true,
    },
    durationHours: {
      type: Number,
      required: true,
      min: 1,
    },
    city: {
      type: String,
      required: true,
      trim: true,
    },
    addressSummary: {
      type: String,
      required: true,
      trim: true,
    },
    careRecipientName: {
      type: String,
      required: true,
      trim: true,
    },
    clinicalNotes: {
      type: String,
      trim: true,
    },
    serviceRateInr: {
      type: Number,
      required: true,
      min: 0,
    },
    platformFeeInr: {
      type: Number,
      required: true,
      min: 0,
    },
    totalAmountInr: {
      type: Number,
      required: true,
      min: 0,
    },
    paymentStatus: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: 'PENDING',
      required: true,
    },
    idempotencyKey: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    timeline: {
      type: [timelineEntrySchema],
      default: [],
    },
  },
  {
    collection: 'bookings',
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.__v;
        return ret;
      },
    },
  },
);

bookingSchema.index({ patientId: 1, createdAt: -1 });
bookingSchema.index({ nurseId: 1, status: 1 });
bookingSchema.index({ agencyId: 1, status: 1 });
bookingSchema.index({ assignedNurseId: 1, status: 1 });

export const BookingModel: Model<BookingDocument> =
  mongoose.models.Booking || mongoose.model<BookingDocument>('Booking', bookingSchema);
