import mongoose, { Model, Schema } from 'mongoose';

/** One document per nurse while a booking is being written; the unique _id is the lock. */
export interface INurseLock {
  _id: string;
  lockedAt: Date;
}

const nurseLockSchema = new Schema<INurseLock>(
  { _id: { type: String }, lockedAt: { type: Date, required: true } },
  { collection: 'nurse_locks', versionKey: false },
);

export const NurseLockModel: Model<INurseLock> =
  mongoose.models.NurseLock || mongoose.model<INurseLock>('NurseLock', nurseLockSchema);
