import 'server-only';
import { env } from '@/lib/env';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { appDataDir, db } from './db';
import { exportJobs } from '@appora/database';
import { eq } from 'drizzle-orm';

const EXPORT_QUEUE = 'appora-export';

/**
 * Route Handlers only enqueue. With Redis + PostgreSQL configured, the
 * long-lived worker consumes BullMQ. Local development falls back to a detached
 * `tsx` process that runs the exact same runner from the shared private storage
 * directory, so no Chromium work happens inside Next.js.
 */
export async function enqueueExport(jobId: string): Promise<'redis' | 'local'> {
  if (env.REDIS_URL) {
    const { Queue } = await import('bullmq');
    const { default: IORedis } = await import('ioredis');
    const connection = new IORedis(env.REDIS_URL, {
      maxRetriesPerRequest: null,
      enableReadyCheck: true,
    });
    const queue = new Queue<{ jobId: string }>(EXPORT_QUEUE, { connection });
    try {
      await queue.add(
        'render-export',
        { jobId },
        {
          attempts: env.APPORA_EXPORT_MAX_ATTEMPTS,
          backoff: { type: 'exponential', delay: 2_000 },
          removeOnComplete: 100,
          removeOnFail: 200,
          jobId: `export-${jobId}`,
        },
      );
      return 'redis';
    } finally {
      await queue.close();
      connection.disconnect();
    }
  }

  await spawnLocalExport(jobId);
  return 'local';
}

export async function removeQueuedExport(jobId: string): Promise<void> {
  if (!env.REDIS_URL) return;
  const { Queue } = await import('bullmq');
  const { default: IORedis } = await import('ioredis');
  const connection = new IORedis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
  });
  const queue = new Queue<{ jobId: string }>(EXPORT_QUEUE, { connection });
  try {
    const job = await queue.getJob(`export-${jobId}`);
    if (job) {
      const state = await job.getState();
      if (state === 'waiting' || state === 'delayed') await job.remove();
    }
  } finally {
    await queue.close();
    connection.disconnect();
  }
}

async function spawnLocalExport(jobId: string): Promise<void> {
  const repoRoot = path.resolve(process.cwd(), '../..');
  const child = spawn(
    'pnpm',
    ['--filter', '@appora/worker', 'exec', 'tsx', 'src/cli.ts', 'export:local', jobId],
    {
      cwd: repoRoot,
      detached: true,
      stdio: 'ignore',
      env: { ...process.env, APPORA_DATA_DIR: appDataDir() },
    },
  );
  child.on('error', (error) => {
    console.error(`[appora] Could not start the local export runner: ${error.message}`);
    void db()
      .then((database) =>
        database
          .update(exportJobs)
          .set({
            status: 'failed',
            error: `Could not start the local export runner: ${error.message}`,
            updatedAt: new Date(),
          })
          .where(eq(exportJobs.id, jobId)),
      )
      .catch(() => undefined);
  });
  child.unref();

  // Give operators a small breadcrumb without failing the request: the job row
  // remains queued and the status endpoint reports the stalled job honestly.
  const database = await db();
  await database.update(exportJobs).set({ updatedAt: new Date() }).where(eq(exportJobs.id, jobId));
}
