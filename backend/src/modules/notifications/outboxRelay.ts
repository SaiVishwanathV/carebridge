import type { Producer } from 'kafkajs';
import { BOOKING_TOPIC, ensureTopics, kafka } from '../../config/kafka';
import { logger } from '../../common/logger';
import { OutboxModel, type BookingEvent } from '../../models/Notification';

const INTERVAL_MS = 2000;

/** Moves queued events to Kafka. Runs inside the API; the emails are sent by the worker. */
export function startOutboxRelay(): () => Promise<void> {
  let producer: Producer | null = null;
  let busy = false;
  let reported = false;

  const publishPending = async () => {
    if (busy) return;
    busy = true;
    try {
      const pending = await OutboxModel.find({ publishedAt: null }).sort({ createdAt: 1 }).limit(100);
      if (pending.length === 0) return;
      if (!producer) {
        await ensureTopics();
        const next = kafka.producer();
        await next.connect();
        producer = next;
      }
      for (const row of pending) {
        const event: BookingEvent = {
          eventId: row.eventId,
          type: row.type,
          bookingId: row.bookingId.toString(),
          occurredAt: row.createdAt.toISOString(),
        };
        // Keyed by booking, so one booking's events stay in order.
        await producer.send({ topic: BOOKING_TOPIC, messages: [{ key: event.bookingId, value: JSON.stringify(event) }] });
        row.publishedAt = new Date();
        await row.save();
      }
      reported = false;
    } catch (err) {
      if (!reported) logger.warn({ err }, 'Kafka unavailable; booking notifications are queued and will be retried');
      reported = true;
      await producer?.disconnect().catch(() => undefined);
      producer = null;
    } finally {
      busy = false;
    }
  };

  const timer = setInterval(() => void publishPending(), INTERVAL_MS);
  return async () => {
    clearInterval(timer);
    await producer?.disconnect();
  };
}
