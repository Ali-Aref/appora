import 'server-only';
import { z } from 'zod';

const DEV_AUTH_SECRET = 'appora-dev-only-secret-change-me-0123456789';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_URL: z.string().url().default('http://localhost:3000'),
  AUTH_SECRET: z.string().min(32).default(DEV_AUTH_SECRET),
  AUTH_TRUST_HOST: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
  DATABASE_URL: z.string().url().optional(),
  REDIS_URL: z.string().url().optional(),
  S3_ENDPOINT: z.string().url().optional(),
  S3_REGION: z.string().default('us-east-1'),
  S3_BUCKET: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  S3_FORCE_PATH_STYLE: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
  APPORA_DATA_DIR: z.string().default('.data'),
  APPORA_MAX_UPLOAD_BYTES: z.coerce
    .number()
    .int()
    .positive()
    .default(20 * 1024 * 1024),
  APPORA_RENDER_TIMEOUT_MS: z.coerce.number().int().positive().default(120_000),
  /** Comma-separated emails granted the platform administrator role on sign-up. */
  ADMIN_EMAILS: z.string().default(''),
});

export type AppEnv = z.infer<typeof envSchema>;

function buildEnv(): AppEnv {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || '<root>'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid server environment: ${details}`);
  }
  const value = parsed.data;
  if (value.NODE_ENV === 'production' && value.AUTH_SECRET === DEV_AUTH_SECRET) {
    console.warn(
      '[appora] AUTH_SECRET is using the development default. Set AUTH_SECRET before deploying to production.',
    );
  }
  return value;
}

export const env: AppEnv = buildEnv();

/** Emails that receive the platform administrator role at sign-up. */
export const adminEmails: ReadonlySet<string> = new Set(
  env.ADMIN_EMAILS.split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean),
);

export function serviceStatus() {
  return {
    database: env.DATABASE_URL ? 'postgres' : 'pglite-local',
    queue: env.REDIS_URL ? 'configured' : 'not-configured',
    objectStorage: env.S3_BUCKET ? 's3-interface' : 'local-private',
    auth: env.AUTH_SECRET === DEV_AUTH_SECRET ? 'development-default-secret' : 'configured',
  } as const;
}
