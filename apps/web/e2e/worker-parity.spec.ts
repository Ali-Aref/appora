import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { expect, test } from '@playwright/test';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import { canvasPng, waitForLabRender } from './helpers/render';

const exec = promisify(execFile);

test('same-run browser and worker renders are pixel-identical', async ({ page }) => {
  test.setTimeout(180_000);
  await waitForLabRender(page, 'phone', 0);
  const browserPng = await canvasPng(page);

  const dir = await mkdtemp(join(tmpdir(), 'appora-parity-'));
  const workerPath = join(dir, 'worker-phone.png');
  try {
    await exec(
      'pnpm',
      ['--filter', '@appora/worker', 'render', 'phone', '--out', workerPath],
      {
        cwd: process.cwd(),
        env: { ...process.env },
        timeout: 150_000,
        maxBuffer: 8 * 1024 * 1024,
      },
    );
    const workerPng = await readFile(workerPath);
    const a = PNG.sync.read(browserPng);
    const b = PNG.sync.read(workerPng);
    expect([a.width, a.height]).toEqual([b.width, b.height]);

    const diff = new PNG({ width: a.width, height: a.height });
    const changed = pixelmatch(a.data, b.data, diff.data, a.width, a.height, {
      threshold: 0.1,
      includeAA: false,
    });
    expect(changed, `${changed} pixels differ between browser and worker`).toBe(0);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
