import mongoose, { Document, Model, Schema } from 'mongoose';
import { UserRole } from '@carebridge/shared-types';
import { USER_ROLES } from './User';

export interface IAuditEvent {
  eventId: string;
  actorId: string;
  actorRole: UserRole;
  action: string;
  resourceType: string;
  resourceId: string;
  correlationId: string;
  integrityHash: string;
  previousHash: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

export interface AuditEventDocument extends IAuditEvent, Document {}

const auditEventSchema = new Schema<AuditEventDocument>(
  {
    eventId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    actorId: {
      type: String,
      required: true,
      trim: true,
    },
    actorRole: {
      type: String,
      enum: USER_ROLES,
      required: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
    },
    resourceType: {
      type: String,
      required: true,
      trim: true,
    },
    resourceId: {
      type: String,
      required: true,
      trim: true,
    },
    correlationId: {
      type: String,
      required: true,
      trim: true,
    },
    integrityHash: {
      type: String,
      required: true,
      trim: true,
    },
    previousHash: {
      type: String,
      required: true,
      trim: true,
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },
    createdAt: {
      type: Date,
      default: Date.now,
      required: true,
      immutable: true,
    },
  },
  {
    collection: 'auditevents',
    timestamps: false,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.__v;
        return ret;
      },
    },
  },
);

auditEventSchema.index({ createdAt: -1 });
auditEventSchema.index({ actorId: 1, createdAt: -1 });
auditEventSchema.index({ resourceType: 1, resourceId: 1 });
auditEventSchema.index({ correlationId: 1 });

export const AuditEventModel: Model<AuditEventDocument> =
  mongoose.models.AuditEvent || mongoose.model<AuditEventDocument>('AuditEvent', auditEventSchema);
