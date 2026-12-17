import { UserModel } from '../models';

/** Accounts whose provider profiles must not be listed, booked or assigned. */
const BLOCKED = ['SUSPENDED', 'DEACTIVATED'];

export function unavailableUserIds() {
  return UserModel.find({ status: { $in: BLOCKED } }).distinct('_id');
}

export async function isUnavailableUser(userId: unknown): Promise<boolean> {
  return Boolean(await UserModel.exists({ _id: userId, status: { $in: BLOCKED } }));
}
