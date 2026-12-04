import { getWorkerEnv } from './env';
import { startRenderWorker, stopRenderWorker } from './queue';

async function main() {
  const env = getWorkerEnv();
  if (!env.REDIS_URL) {
    throw new Error(
      'Worker queue mode requires REDIS_URL. Use `pnpm --filter @appora/worker render <fixture>` for a one-shot render without Redis, or start local services with `pnpm deps:up`.',
    );
  }

  const state = await startRenderWorker();
  let stopping = false;

  const shutdown = async (signal: string) => {
    if (stopping) return;
    stopping = true;
    console.info(`[worker] ${signal} received, draining…`);
    await stopRenderWorker(state);
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((error: unknown) => {
  console.error(`[worker] startup failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
