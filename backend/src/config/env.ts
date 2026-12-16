import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  FRONTEND_URL: z.string().default('http://localhost:5173'),
  MONGODB_URI: z.string().default('mongodb://localhost:27017/carebridge'),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  RUSTFS_ENDPOINT: z.string().default('http://localhost:9000'),
  // Address the browser uses for presigned URLs, when it differs from the server's (Docker).
  RUSTFS_PUBLIC_ENDPOINT: z.string().optional(),
  RUSTFS_REGION: z.string().default('us-east-1'),
  RUSTFS_BUCKET: z.string().default('carebridge-private'),
  RUSTFS_ACCESS_KEY: z.string().default('carebridge_rustfs_key'),
  RUSTFS_SECRET_KEY: z.string().default('carebridge_rustfs_secret_change_me'),
  JWT_ACCESS_SECRET: z.string().min(16).default('dev_access_secret_carebridge_2026_change_me'),
  JWT_REFRESH_SECRET: z.string().min(16).default('dev_refresh_secret_carebridge_2026_change_me'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  RAZORPAY_KEY_ID: z.string().default('rzp_test_placeholder'),
  RAZORPAY_KEY_SECRET: z.string().default('rzp_test_secret_placeholder'),
});

export type AppEnv = z.infer<typeof envSchema>;

export const env: AppEnv = envSchema.parse(process.env);
