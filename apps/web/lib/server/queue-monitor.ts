import 'server-only';
import { exportJobs } from '@appora/database';
import { inArray, sql } from 'drizzle-orm';
import { env } from '@/lib/env';
import { db } from './db';

export type QueueStatus = {
  mode: 'redis' | 'local-runner' | 'not-configured';
  counts: Record<string, number>;
  oldestQueuedAt: string | null;
  healthy: boolean;
};

export async function queueStatus(): Promise<QueueStatus> {
  const database = await db();
  const rows = await database
    .select({ status: exportJobs.status, count: sql<number>`count(*)::int` })
    .from(exportJobs)
    .groupBy(exportJobs.status);
  const counts = Object.fromEntries(rows.map((row) => [row.status, Number(row.count)]));
  const oldest = await database
    .select({ createdAt: exportJobs.createdAt })
    .from(exportJobs)
    .where(inArray(exportJobs.status, ['queued', 'processing']))
    .orderBy(exportJobs.createdAt)
    .limit(1);

  if (!env.REDIS_URL) {
    return {
      mode: 'local-runner',
      counts,
      oldestQueuedAt: oldest[0]?.createdAt.toISOString() ?? null,
      healthy: true,
    };
  }

  try {
    const { Queue } = await import('bullmq');
    const { default: IORedis } = await import('ioredis');
    const connection = new IORedis(env.REDIS_URL, {
      maxRetriesPerRequest: 1,
      enableReadyCheck: true,
      lazyConnect: true,
    });
    try {
      await connection.connect();
      const queue = new Queue('appora-export', { connection });
      try {
        const redisCounts = await queue.getJobCounts(
          'waiting',
          'active',
          'delayed',
          'failed',
          'completed',
        );
        return {
          mode: 'redis',
          counts: { ...counts, ...redisCounts },
          oldestQueuedAt: oldest[0]?.createdAt.toISOString() ?? null,
          healthy: true,
        };
      } finally {
        await queue.close();
      }
    } finally {
      connection.disconnect();
    }
  } catch {
    return {
      mode: 'redis',
      counts,
      oldestQueuedAt: oldest[0]?.createdAt.toISOString() ?? null,
      healthy: false,
    };
  }
}
