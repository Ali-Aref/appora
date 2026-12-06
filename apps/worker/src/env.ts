import { z } from 'zod';

const workerEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  REDIS_URL: z.string().url().optional(),
  APPORA_RENDER_CONCURRENCY: z.coerce.number().int().min(1).max(16).default(2),
  APPORA_RENDER_TIMEOUT_MS: z.coerce.number().int().min(1_000).default(120_000),
  APPORA_FONT_DIR: z.string().optional(),
  APPORA_DATA_DIR: z.string().default('.data'),
  APPORA_OUTPUT_DIR: z.string().default('out'),
  APPORA_EXPORT_MEMORY_MB: z.coerce.number().int().min(256).max(8192).default(1024),
  APPORA_EXPORT_JOB_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(10_000)
    .default(30 * 60 * 1000),
  APPORA_EXPORT_MAX_FILES: z.coerce.number().int().min(1).max(2000).default(216),
  APPORA_EXPORT_MAX_PIXELS: z.coerce.number().int().min(1).default(1_200_000_000),
  APPORA_EXPORT_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(3),
  APPORA_WORKER_REQUIRE_QUEUE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
});

export type WorkerEnv = z.infer<typeof workerEnvSchema>;

let cached: WorkerEnv | null = null;

export function getWorkerEnv(): WorkerEnv {
  if (cached) return cached;
  const parsed = workerEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || '<root>'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid worker environment: ${details}`);
  }
  cached = parsed.data;
  return cached;
}
