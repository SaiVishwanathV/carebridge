import {
  CreateBucketCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutBucketCorsCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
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

const presignClient = new S3Client({
  region: env.RUSTFS_REGION,
  endpoint: env.RUSTFS_PUBLIC_ENDPOINT || env.RUSTFS_ENDPOINT,
  forcePathStyle: true,
  credentials: {
    accessKeyId: env.RUSTFS_ACCESS_KEY,
    secretAccessKey: env.RUSTFS_SECRET_KEY,
  },
});

/** Lets the browser upload directly to the bucket from the frontend's origin. */
async function allowBrowserUploads(): Promise<void> {
  try {
    await s3Client.send(
      new PutBucketCorsCommand({
        Bucket: env.RUSTFS_BUCKET,
        CORSConfiguration: {
          CORSRules: [
            {
              AllowedOrigins: [env.FRONTEND_URL],
              AllowedMethods: ['GET', 'PUT'],
              AllowedHeaders: ['*'],
            },
          ],
        },
      }),
    );
  } catch (err) {
    logger.warn({ err }, 'Could not set CORS rules on the RustFS bucket');
  }
}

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
  await allowBrowserUploads();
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
  return getSignedUrl(presignClient, command, { expiresIn });
}

export async function createPresignedDownloadUrl(key: string, expiresIn = 300): Promise<string> {
  const command = new GetObjectCommand({
    Bucket: env.RUSTFS_BUCKET,
    Key: key,
  });
  return getSignedUrl(presignClient, command, { expiresIn });
}

/** Size in bytes of a stored object, or null if there is none. */
export async function getObjectSize(key: string): Promise<number | null> {
  try {
    const head = await s3Client.send(new HeadObjectCommand({ Bucket: env.RUSTFS_BUCKET, Key: key }));
    return head.ContentLength ?? 0;
  } catch (err) {
    if ((err as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode === 404) return null;
    throw err;
  }
}

export async function deleteObject(key: string): Promise<void> {
  await s3Client.send(new DeleteObjectCommand({ Bucket: env.RUSTFS_BUCKET, Key: key }));
}
