import mongoose from 'mongoose';
import { env } from './env';
import { logger } from '../common/logger';

export async function connectMongoDB(): Promise<void> {
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.MONGODB_URI, {
    serverSelectionTimeoutMS: 5000,
  });
  logger.info('Connected to MongoDB');
}

export async function disconnectMongoDB(): Promise<void> {
  await mongoose.disconnect();
  logger.info('Disconnected from MongoDB');
}

export function isMongoHealthy(): boolean {
  return mongoose.connection.readyState === 1;
}
