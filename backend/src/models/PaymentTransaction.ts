import mongoose, { Document, Model, Schema, Types } from 'mongoose';
import { PaymentStatus } from '@carebridge/shared-types';
import { PAYMENT_STATUSES } from './Booking';

export interface IPaymentTransaction {
  bookingId: Types.ObjectId;
  patientId: Types.ObjectId;
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  amountInr: number;
  currency: string;
  status: PaymentStatus;
  idempotencyKey: string;
  testMode: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaymentTransactionDocument extends IPaymentTransaction, Document {}

const paymentTransactionSchema = new Schema<PaymentTransactionDocument>(
  {
    bookingId: {
      type: Schema.Types.ObjectId,
      ref: 'Booking',
      required: true,
      index: true,
    },
    patientId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    razorpayOrderId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    razorpayPaymentId: {
      type: String,
      trim: true,
    },
    amountInr: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: 'INR',
      required: true,
      uppercase: true,
      trim: true,
    },
    status: {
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
    testMode: {
      type: Boolean,
      default: true,
      required: true,
    },
  },
  {
    collection: 'paymenttransactions',
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.__v;
        return ret;
      },
    },
  },
);

paymentTransactionSchema.index({ patientId: 1, createdAt: -1 });

export const PaymentTransactionModel: Model<PaymentTransactionDocument> =
  mongoose.models.PaymentTransaction ||
  mongoose.model<PaymentTransactionDocument>('PaymentTransaction', paymentTransactionSchema);
