import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Queue, Worker, type Job } from 'bullmq';
import IORedis from 'ioredis';
import { z } from 'zod';
import { getWorkerEnv } from './env';
import { runExportJob } from './export-runner';
import { closeRenderer, renderFixture } from './render';

export const RENDER_QUEUE = 'appora-render';
export const EXPORT_QUEUE = 'appora-export';

const renderJobSchema = z.object({
  fixtureId: z.string().min(1),
  artboardIndex: z.number().int().min(0).optional(),
  idempotencyKey: z.string().min(1).optional(),
});

export type RenderJob = z.infer<typeof renderJobSchema>;

export type QueueConnection = {
  connection: IORedis;
  queue: Queue<RenderJob>;
  worker: Worker<RenderJob>;
  exportQueue: Queue<{ jobId: string }>;
  exportWorker: Worker<{ jobId: string }>;
};

function redisUrl(): string {
  const env = getWorkerEnv();
  if (!env.REDIS_URL) {
    throw new Error(
      'REDIS_URL is not configured. Start the local dependency stack with `pnpm deps:up` and set REDIS_URL (see .env.example).',
    );
  }
  return env.REDIS_URL;
}

function createConnection(): IORedis {
  return new IORedis(redisUrl(), {
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
  });
}

export async function enqueueRenderJob(payload: RenderJob): Promise<string> {
  const parsed = renderJobSchema.parse(payload);
  const connection = createConnection();
  const queue = new Queue<RenderJob>(RENDER_QUEUE, { connection });
  try {
    const job = await queue.add('render-fixture', parsed, {
      attempts: 2,
      backoff: { type: 'exponential', delay: 2_000 },
      removeOnComplete: 50,
      removeOnFail: 100,
      jobId: parsed.idempotencyKey,
    });
    return String(job.id);
  } finally {
    await queue.close();
    connection.disconnect();
  }
}

export async function enqueueExportJob(jobId: string): Promise<string> {
  const connection = createConnection();
  const queue = new Queue<{ jobId: string }>(EXPORT_QUEUE, { connection });
  const maxAttempts = getWorkerEnv().APPORA_EXPORT_MAX_ATTEMPTS;
  try {
    const job = await queue.add(
      'render-export',
      { jobId },
      {
        attempts: maxAttempts,
        backoff: { type: 'exponential', delay: 2_000 },
        removeOnComplete: 100,
        removeOnFail: 200,
        jobId: `export-${jobId}`,
      },
    );
    return String(job.id);
  } finally {
    await queue.close();
    connection.disconnect();
  }
}

export async function cancelQueuedExportJob(jobId: string): Promise<boolean> {
  const connection = createConnection();
  const queue = new Queue<{ jobId: string }>(EXPORT_QUEUE, { connection });
  try {
    const job = await queue.getJob(`export-${jobId}`);
    if (!job) return false;
    const state = await job.getState();
    if (state === 'waiting' || state === 'delayed') {
      await job.remove();
      return true;
    }
    return false;
  } finally {
    await queue.close();
    connection.disconnect();
  }
}

async function processRenderJob(job: Job<RenderJob>): Promise<{
  fixtureId: string;
  width: number;
  height: number;
  bytes: number;
  checksum: string;
  path: string;
}> {
  const payload = renderJobSchema.parse(job.data);
  const env = getWorkerEnv();
  const result = await renderFixture(payload.fixtureId, {
    artboardIndex: payload.artboardIndex,
  });
  const outDir = resolve(process.cwd(), env.APPORA_OUTPUT_DIR);
  await mkdir(outDir, { recursive: true });
  const path = resolve(outDir, `${payload.fixtureId}-${result.artboardIndex + 1}.png`);
  await writeFile(path, result.bytes);
  await job.updateProgress(100);
  return {
    fixtureId: payload.fixtureId,
    width: result.width,
    height: result.height,
    bytes: result.pngBytes,
    checksum: result.checksum,
    path,
  };
}

export async function startRenderWorker(): Promise<QueueConnection> {
  const env = getWorkerEnv();
  const connection = createConnection();
  const queue = new Queue<RenderJob>(RENDER_QUEUE, { connection });
  const worker = new Worker<RenderJob>(RENDER_QUEUE, processRenderJob, {
    connection,
    concurrency: env.APPORA_RENDER_CONCURRENCY,
    lockDuration: env.APPORA_RENDER_TIMEOUT_MS,
  });
  const exportQueue = new Queue<{ jobId: string }>(EXPORT_QUEUE, { connection });
  const exportWorker = new Worker<{ jobId: string }>(
    EXPORT_QUEUE,
    async (job) => {
      const result = await runExportJob(job.data.jobId);
      if (result.status === 'failed') throw new Error(result.error ?? 'Export failed.');
      return { status: result.status, files: result.completedFiles, zipBytes: result.zipBytes };
    },
    {
      connection,
      concurrency: env.APPORA_RENDER_CONCURRENCY,
      lockDuration: env.APPORA_RENDER_TIMEOUT_MS,
      maxStalledCount: 2,
    },
  );

  worker.on('completed', (job, result) => {
    console.info(
      `[worker] completed ${job.id} fixture=${result.fixtureId} ${result.width}x${result.height} ${result.bytes} bytes`,
    );
  });
  worker.on('failed', (job, error) => {
    console.error(`[worker] failed ${job?.id ?? 'unknown'}: ${error.message}`);
  });
  worker.on('error', (error) => {
    console.error(`[worker] queue error: ${error.message}`);
  });
  exportWorker.on('completed', (job, result) => {
    console.info(
      `[worker] export ${job.id} ${result.status} files=${result.files} zip=${result.zipBytes ?? 0} bytes`,
    );
  });
  exportWorker.on('failed', (job, error) => {
    console.error(`[worker] export failed ${job?.id ?? 'unknown'}: ${error.message}`);
  });
  exportWorker.on('stalled', (jobId) => {
    console.warn(`[worker] export stalled ${jobId}; BullMQ will retry when the lock expires.`);
  });
  exportWorker.on('error', (error) => {
    console.error(`[worker] export queue error: ${error.message}`);
  });

  console.info(
    `[worker] consuming "${RENDER_QUEUE}" and "${EXPORT_QUEUE}" concurrency=${env.APPORA_RENDER_CONCURRENCY} redis=${redactRedis(env.REDIS_URL ?? '')}`,
  );

  return { connection, queue, worker, exportQueue, exportWorker };
}

export async function stopRenderWorker(state: QueueConnection): Promise<void> {
  await state.exportWorker.close();
  await state.exportQueue.close();
  await state.worker.close();
  await state.queue.close();
  state.connection.disconnect();
  await closeRenderer();
}

function redactRedis(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.protocol}//${parsed.hostname}:${parsed.port || '6379'}`;
  } catch {
    return '<invalid-url>';
  }
}
