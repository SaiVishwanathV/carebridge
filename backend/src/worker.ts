import { connectMongoDB, disconnectMongoDB } from './config/database';
import { BOOKING_TOPIC, DEAD_LETTER_TOPIC, ensureTopics, kafka } from './config/kafka';
import { logger } from './common/logger';
import { sendBookingEmails } from './modules/notifications/emails';
import type { BookingEvent } from './models/Notification';

const ATTEMPTS = 3;

/** Notification worker: reads booking events from Kafka and sends the emails. */
async function start() {
  await connectMongoDB();
  await ensureTopics();
  const consumer = kafka.consumer({ groupId: 'carebridge-notifications' });
  const producer = kafka.producer();
  await producer.connect();
  await consumer.connect();
  await consumer.subscribe({ topic: BOOKING_TOPIC, fromBeginning: true });

  await consumer.run({
    eachMessage: async ({ message, heartbeat }) => {
      const raw = message.value?.toString() ?? '';
      for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
        try {
          await sendBookingEmails(JSON.parse(raw) as BookingEvent);
          return;
        } catch (err) {
          logger.warn({ err, attempt }, 'Booking notification failed');
          await heartbeat();
          await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
        }
      }
      // Park it so one bad message does not block the ones behind it.
      await producer.send({ topic: DEAD_LETTER_TOPIC, messages: [{ key: message.key, value: raw }] });
    },
  });
  logger.info({ topic: BOOKING_TOPIC }, 'Notification worker listening');

  const shutdown = async () => {
    await consumer.disconnect();
    await producer.disconnect();
    await disconnectMongoDB();
    process.exit(0);
  };
  process.on('SIGTERM', () => void shutdown());
  process.on('SIGINT', () => void shutdown());
}

start().catch((err) => {
  logger.error({ err }, 'Notification worker failed to start');
  process.exit(1);
});
