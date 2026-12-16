import mongoose, { Document, Model, Schema, Types } from 'mongoose';

export interface IExternalIdentity {
  userId: Types.ObjectId;
  provider: string;
  providerSubjectId: string;
  emailAtProvider?: string;
  linkedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface ExternalIdentityDocument extends IExternalIdentity, Document {}

const externalIdentitySchema = new Schema<ExternalIdentityDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    provider: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    providerSubjectId: {
      type: String,
      required: true,
      trim: true,
    },
    emailAtProvider: {
      type: String,
      trim: true,
      lowercase: true,
    },
    linkedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
  },
  {
    collection: 'useridentities',
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.__v;
        return ret;
      },
    },
  },
);

externalIdentitySchema.index({ provider: 1, providerSubjectId: 1 }, { unique: true });

export const ExternalIdentityModel: Model<ExternalIdentityDocument> =
  mongoose.models.ExternalIdentity ||
  mongoose.model<ExternalIdentityDocument>('ExternalIdentity', externalIdentitySchema);
