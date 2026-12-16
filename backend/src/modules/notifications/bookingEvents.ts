import { v4 as uuidv4 } from 'uuid';
import { logger } from '../../common/logger';
import type { BookingDocument } from '../../models';
import { OutboxModel, type BookingEventType } from '../../models/Notification';

/** Records that something happened to a booking. A failure here never fails the booking. */
export async function enqueueBookingEvent(type: BookingEventType, booking: BookingDocument): Promise<void> {
  try {
    await OutboxModel.create({ eventId: uuidv4(), type, bookingId: booking._id });
  } catch (err) {
    logger.error({ err, type, bookingId: String(booking._id) }, 'Could not queue booking notification');
  }
}
