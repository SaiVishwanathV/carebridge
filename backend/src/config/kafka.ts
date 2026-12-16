import { Kafka, logLevel } from 'kafkajs';
import { env } from './env';

export const kafka = new Kafka({
  clientId: 'carebridge',
  brokers: env.KAFKA_BROKERS.split(',').map((broker) => broker.trim()),
  logLevel: logLevel.NOTHING,
  retry: { initialRetryTime: 300, retries: 5 },
});

export const BOOKING_TOPIC = 'carebridge.booking-events';
export const DEAD_LETTER_TOPIC = 'carebridge.booking-events.dead-letter';

export async function ensureTopics(): Promise<void> {
  const admin = kafka.admin();
  await admin.connect();
  try {
    await admin.createTopics({
      topics: [{ topic: BOOKING_TOPIC, numPartitions: 3 }, { topic: DEAD_LETTER_TOPIC }],
    });
  } finally {
    await admin.disconnect();
  }
}
