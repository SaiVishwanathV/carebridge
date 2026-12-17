import mongoose, { Model, Schema, Types } from 'mongoose';

export type BookingEventType =
  | 'booking.created'
  | 'booking.accepted'
  | 'booking.assigned'
  | 'booking.rejected'
  | 'booking.cancelled';

export interface BookingEvent {
  eventId: string;
  type: BookingEventType;
  bookingId: string;
  occurredAt: string;
}

/** Events wait here until Kafka has them, so a Kafka outage loses nothing. */
export interface IOutboxEvent {
  eventId: string;
  type: BookingEventType;
  bookingId: Types.ObjectId;
  publishedAt?: Date | null;
  createdAt: Date;
}

const outboxSchema = new Schema<IOutboxEvent>(
  {
    eventId: { type: String, required: true, unique: true },
    type: { type: String, required: true },
    bookingId: { type: Schema.Types.ObjectId, required: true },
    publishedAt: { type: Date, default: null },
  },
  { collection: 'notification_outbox', timestamps: { createdAt: true, updatedAt: false } },
);
// Published events are kept for a week; unpublished ones (null) never expire.
outboxSchema.index({ publishedAt: 1 }, { expireAfterSeconds: 7 * 24 * 3600 });

/** One row per email sent, so a redelivered Kafka message does not mail twice. */
const deliverySchema = new Schema(
  { _id: { type: String }, sentAt: { type: Date, default: Date.now, expires: 30 * 24 * 3600 } },
  { collection: 'notification_deliveries', versionKey: false },
);

export const OutboxModel: Model<IOutboxEvent> =
  mongoose.models.OutboxEvent || mongoose.model<IOutboxEvent>('OutboxEvent', outboxSchema);

export const DeliveryModel: Model<{ _id: string; sentAt: Date }> =
  mongoose.models.NotificationDelivery ||
  mongoose.model<{ _id: string; sentAt: Date }>('NotificationDelivery', deliverySchema);
