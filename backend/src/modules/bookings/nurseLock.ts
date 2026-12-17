import { conflictError } from '../../common/errors';
import { NurseLockModel } from '../../models/NurseLock';

const STALE_MS = 30_000;
const WAIT_MS = 50;
const ATTEMPTS = 100;

/**
 * Runs "check the nurse is free, then save" one request at a time per nurse, so two
 * patients cannot both pass the check. The lock lives in MongoDB, so it also holds
 * across several API instances.
 */
export async function withNurseLock<T>(nurseId: string, work: () => Promise<T>): Promise<T> {
  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    try {
      await NurseLockModel.create({ _id: nurseId, lockedAt: new Date() });
    } catch (err) {
      if ((err as { code?: number }).code !== 11000) throw err;
      // Free a lock left behind by a crashed process, then try again.
      await NurseLockModel.deleteOne({ _id: nurseId, lockedAt: { $lt: new Date(Date.now() - STALE_MS) } });
      await new Promise((resolve) => setTimeout(resolve, WAIT_MS));
      continue;
    }
    try {
      return await work();
    } finally {
      await NurseLockModel.deleteOne({ _id: nurseId });
    }
  }
  throw conflictError('BOOKING_SLOT_UNAVAILABLE', 'This nurse is being booked right now. Please try again.');
}
