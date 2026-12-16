import mongoose, { Document, Model, Schema, Types } from 'mongoose';

export interface ILoginSecurityEvent {
  userId?: Types.ObjectId;
  email?: string;
  eventType: string;
  ipAddress: string;
  userAgent: string;
  success: boolean;
  detail: string;
  createdAt: Date;
}

export interface LoginSecurityEventDocument extends ILoginSecurityEvent, Document {}

const loginSecurityEventSchema = new Schema<LoginSecurityEventDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      index: true,
    },
    eventType: {
      type: String,
      required: true,
      trim: true,
    },
    ipAddress: {
      type: String,
      required: true,
    },
    userAgent: {
      type: String,
      required: true,
      default: 'unknown',
    },
    success: {
      type: Boolean,
      required: true,
    },
    detail: {
      type: String,
      default: '',
    },
    createdAt: {
      type: Date,
      default: Date.now,
      required: true,
      immutable: true,
    },
  },
  {
    collection: 'loginsecurityevents',
    timestamps: false,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.__v;
        return ret;
      },
    },
  },
);

loginSecurityEventSchema.index({ userId: 1, createdAt: -1 });
loginSecurityEventSchema.index({ email: 1, createdAt: -1 });
loginSecurityEventSchema.index({ createdAt: 1 }, { expireAfterSeconds: 15552000 });

export const LoginSecurityEventModel: Model<LoginSecurityEventDocument> =
  mongoose.models.LoginSecurityEvent ||
  mongoose.model<LoginSecurityEventDocument>('LoginSecurityEvent', loginSecurityEventSchema);
