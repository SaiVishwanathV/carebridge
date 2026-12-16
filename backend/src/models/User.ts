import mongoose, { Document, Model, Schema } from 'mongoose';
import { AccountStatus, UserRole } from '@carebridge/shared-types';

export const USER_ROLES: UserRole[] = [
  'PATIENT',
  'INDEPENDENT_NURSE',
  'AGENCY_OWNER',
  'AGENCY_STAFF',
  'PLATFORM_ADMIN',
  'FINANCE_ADMIN',
  'AUDIT_ADMIN',
  'SECURITY_ADMIN',
];

export const ACCOUNT_STATUSES: AccountStatus[] = [
  'ACTIVE',
  'SUSPENDED',
  'PENDING_VERIFICATION',
  'DEACTIVATED',
];

export interface IUser {
  username: string;
  email: string;
  fullName: string;
  phone?: string;
  passwordHash: string;
  role: UserRole;
  status: AccountStatus;
  emailVerified: boolean;
  failedLoginAttempts: number;
  lockedUntil?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserDocument extends IUser, Document {}

const userSchema = new Schema<UserDocument>(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      enum: USER_ROLES,
      required: true,
    },
    status: {
      type: String,
      enum: ACCOUNT_STATUSES,
      default: 'ACTIVE',
      required: true,
    },
    emailVerified: {
      type: Boolean,
      default: false,
      required: true,
    },
    failedLoginAttempts: {
      type: Number,
      default: 0,
      required: true,
      min: 0,
    },
    lockedUntil: {
      type: Date,
      default: null,
    },
  },
  {
    collection: 'users',
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.passwordHash;
        delete ret.__v;
        return ret;
      },
    },
  },
);

userSchema.index({ role: 1, status: 1 });

export const UserModel: Model<UserDocument> =
  mongoose.models.User || mongoose.model<UserDocument>('User', userSchema);
