import { existsSync } from 'node:fs';
import { dirname, isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getWorkerEnv } from './env';

const here = dirname(fileURLToPath(import.meta.url));

/** apps/worker/src -> repository root */
export const repoRoot = resolve(here, '../../..');

/**
 * The web app resolves a relative APPORA_DATA_DIR against its own working
 * directory (`apps/web`). The worker accepts the same variable but searches the
 * conventional locations first so a local `pnpm dev` + `pnpm dev:worker` pair
 * shares the same private asset root without extra configuration.
 */
export function appDataDir(): string {
  const configured = getWorkerEnv().APPORA_DATA_DIR;
  if (isAbsolute(configured)) return configured;
  const candidates = [
    resolve(repoRoot, 'apps/web', configured),
    resolve(repoRoot, configured),
    resolve(process.cwd(), configured),
  ];
  return candidates.find((candidate) => existsSync(candidate)) ?? candidates[0]!;
}

export function objectStorageDir(): string {
  return resolve(appDataDir(), 'assets');
}

export function exportJobDir(jobId: string): string {
  return resolve(objectStorageDir(), 'exports', jobId);
}

export function webPublicFontDir(): string {
  const configured = getWorkerEnv().APPORA_FONT_DIR;
  if (configured) return resolve(configured);
  return resolve(repoRoot, 'apps/web/public/fonts');
}

export function fixtureAssetDir(): string {
  const candidates = [
    resolve(repoRoot, 'packages/test-fixtures/assets'),
    resolve(process.cwd(), '../../packages/test-fixtures/assets'),
    resolve(process.cwd(), 'packages/test-fixtures/assets'),
  ];
  const found = candidates.find((candidate) =>
    existsSync(resolve(candidate, 'capture-phone-dashboard.png')),
  );
  if (!found) {
    throw new Error(`Fixture asset directory not found. Checked: ${candidates.join(', ')}`);
  }
  return found;
}

export function goldenDir(): string {
  return resolve(repoRoot, 'packages/test-fixtures/golden');
}

export function docsDir(): string {
  return resolve(repoRoot, 'docs/spikes');
}
