import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

export const goldenDir = fileURLToPath(
  new URL('../../../../packages/test-fixtures/golden/', import.meta.url),
);

export async function waitForLabRender(page: Page, fixtureId: string, artboardIndex = 0) {
  await page.goto(`/lab/render/${fixtureId}?artboard=${artboardIndex}`);
  const canvas = page.locator('#render-lab-canvas');
  await canvas.waitFor({ state: 'visible' });
  await page.waitForFunction(
    () => window.__APPORA_RENDER_RESULT__?.artboardIndex !== undefined,
    undefined,
    { timeout: 60_000 },
  );
  await page.waitForSelector('#render-lab-canvas[data-render-ready="true"]', { timeout: 60_000 });
  return canvas;
}

export async function canvasPng(page: Page): Promise<Buffer> {
  const dataUrl = await page.locator('#render-lab-canvas').evaluate((element) => {
    const canvas = element as HTMLCanvasElement;
    return canvas.toDataURL('image/png');
  });
  const base64 = dataUrl.split(',')[1];
  if (!base64) throw new Error('Canvas returned no PNG data.');
  return Buffer.from(base64, 'base64');
}

export async function comparePng(actualBytes: Buffer, goldenPath: string) {
  const actual = PNG.sync.read(actualBytes);
  const golden = PNG.sync.read(await readFile(goldenPath));
  const diff = new PNG({ width: golden.width, height: golden.height });
  const changed = pixelmatch(golden.data, actual.data, diff.data, golden.width, golden.height, {
    threshold: 0.1,
    includeAA: false,
  });
  return {
    actual,
    golden,
    changed,
    ratio: changed / (golden.width * golden.height),
  };
}
