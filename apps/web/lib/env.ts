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
  APPORA_MAX_JSON_BYTES: z.coerce
    .number()
    .int()
    .positive()
    .default(25 * 1024 * 1024),
  APPORA_RENDER_TIMEOUT_MS: z.coerce.number().int().positive().default(120_000),
  /** Operational safety limits (not subscription tiers). */
  APPORA_MAX_ACTIVE_EXPORTS_PER_USER: z.coerce.number().int().min(1).max(10).default(2),
  APPORA_MAX_EXPORT_FILES: z.coerce.number().int().min(1).max(1000).default(216),
  APPORA_MAX_EXPORT_PIXELS: z.coerce.number().int().min(1).default(1_200_000_000),
  APPORA_EXPORT_RATE_LIMIT: z.coerce.number().int().min(1).default(12),
  APPORA_EXPORT_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(3),
  APPORA_UPLOAD_RATE_LIMIT: z.coerce.number().int().min(1).default(60),
  APPORA_AUTH_RATE_LIMIT: z.coerce.number().int().min(1).default(10),
  APPORA_AI_RATE_LIMIT: z.coerce.number().int().min(1).default(30),
  /** Optional AI assistance. Disabled or unconfigured means deterministic local helpers only. */
  AI_ENABLED: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
  AI_PROVIDER: z.enum(['local', 'openai-compatible']).default('local'),
  AI_BASE_URL: z.string().url().optional(),
  AI_API_KEY: z.string().min(1).optional(),
  AI_MODEL: z.string().min(1).max(120).default('appora-deterministic-v1'),
  AI_TIMEOUT_MS: z.coerce.number().int().min(1_000).max(60_000).default(20_000),
  AI_MAX_RETRIES: z.coerce.number().int().min(0).max(4).default(2),
  AI_REQUIRE_CONSENT: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
  /** Comma-separated emails granted the platform administrator role on sign-up. */
  ADMIN_EMAILS: z.string().default(''),
  /** Optional store publishing (Sprint 13). Mock mode works without credentials. */
  PUBLISHING_ENABLED: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
  PUBLISH_MODE: z.enum(['mock', 'live']).default('mock'),
  APPLE_PUBLISH_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  GOOGLE_PUBLISH_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  /** 32-byte base64 or 64-character hex key; required for live credentials in production. */
  APPORA_PUBLISH_ENCRYPTION_KEY: z.string().min(1).optional(),
  APPORA_PUBLISH_RATE_LIMIT: z.coerce.number().int().min(1).default(12),
  APPORA_PUBLISH_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(3),
  APPORA_PUBLISH_MAX_TARGETS: z.coerce.number().int().min(1).max(24).default(12),
  APPORA_PUBLISH_TIMEOUT_MS: z.coerce.number().int().min(5_000).default(120_000),
  APPORA_PUBLISH_PROCESSING_TIMEOUT_MS: z.coerce.number().int().min(5_000).default(180_000),
  APPORA_PUBLISH_INVENTORY_TTL_SECONDS: z.coerce.number().int().min(30).default(600),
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
  if (value.NODE_ENV === 'production') {
    const problems: string[] = [];
    if (value.AUTH_SECRET === DEV_AUTH_SECRET)
      problems.push('AUTH_SECRET is the development default');
    if (!value.DATABASE_URL)
      problems.push('DATABASE_URL is not set (production uses local PGlite)');
    if (!value.REDIS_URL)
      problems.push('REDIS_URL is not set (exports fall back to a local runner)');
    if (value.AI_ENABLED && value.AI_PROVIDER === 'openai-compatible' && !value.AI_API_KEY) {
      problems.push('AI_PROVIDER is openai-compatible but AI_API_KEY is missing');
    }
    if (value.AI_PROVIDER === 'openai-compatible' && !value.AI_BASE_URL) {
      problems.push('AI_BASE_URL is required for openai-compatible providers');
    }
    if (
      value.PUBLISHING_ENABLED &&
      value.PUBLISH_MODE === 'live' &&
      !value.APPORA_PUBLISH_ENCRYPTION_KEY
    ) {
      problems.push('APPORA_PUBLISH_ENCRYPTION_KEY is required for live store publishing');
    }
    if (problems.length > 0) {
      console.warn(`[appora] Production configuration review: ${problems.join('; ')}.`);
    }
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
    ai: !env.AI_ENABLED
      ? 'disabled'
      : env.AI_PROVIDER === 'local'
        ? 'local-deterministic'
        : env.AI_API_KEY
          ? 'remote-configured'
          : 'remote-missing-credentials',
    publishing: !env.PUBLISHING_ENABLED
      ? 'disabled'
      : env.PUBLISH_MODE === 'mock'
        ? 'mock'
        : `${env.APPLE_PUBLISH_ENABLED ? 'apple' : ''}${
            env.APPLE_PUBLISH_ENABLED && env.GOOGLE_PUBLISH_ENABLED ? '+' : ''
          }${env.GOOGLE_PUBLISH_ENABLED ? 'google' : ''}`,
  } as const;
}
