import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getWorkerEnv } from './env';

const here = dirname(fileURLToPath(import.meta.url));

/** apps/worker/src -> repository root */
export const repoRoot = resolve(here, '../../..');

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
