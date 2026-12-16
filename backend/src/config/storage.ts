import {
  CreateBucketCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from './env';
import { logger } from '../common/logger';

export const s3Client = new S3Client({
  region: env.RUSTFS_REGION,
  endpoint: env.RUSTFS_ENDPOINT,
  forcePathStyle: true,
  credentials: {
    accessKeyId: env.RUSTFS_ACCESS_KEY,
    secretAccessKey: env.RUSTFS_SECRET_KEY,
  },
});

export async function ensureBucketExists(): Promise<void> {
  try {
    await s3Client.send(new HeadBucketCommand({ Bucket: env.RUSTFS_BUCKET }));
  } catch {
    try {
      await s3Client.send(new CreateBucketCommand({ Bucket: env.RUSTFS_BUCKET }));
      logger.info({ bucket: env.RUSTFS_BUCKET }, 'Created private RustFS bucket');
    } catch (err) {
      logger.warn({ err }, 'Could not ensure RustFS bucket exists yet');
    }
  }
}

export async function isRustFSHealthy(): Promise<boolean> {
  try {
    await s3Client.send(new HeadBucketCommand({ Bucket: env.RUSTFS_BUCKET }));
    return true;
  } catch {
    return false;
  }
}

export async function createPresignedUploadUrl(key: string, contentType: string, expiresIn = 300): Promise<string> {
  const command = new PutObjectCommand({
    Bucket: env.RUSTFS_BUCKET,
    Key: key,
    ContentType: contentType,
  });
  return getSignedUrl(s3Client, command, { expiresIn });
}

export async function createPresignedDownloadUrl(key: string, expiresIn = 300): Promise<string> {
  const command = new GetObjectCommand({
    Bucket: env.RUSTFS_BUCKET,
    Key: key,
  });
  return getSignedUrl(s3Client, command, { expiresIn });
}
