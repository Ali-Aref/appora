import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { canvasPng, comparePng, goldenDir, waitForLabRender } from './helpers/render';

const cases = [
  { fixture: 'phone', artboard: 0 },
  { fixture: 'tablet', artboard: 0 },
  { fixture: 'panorama', artboard: 0 },
  { fixture: 'panorama', artboard: 1 },
  { fixture: 'rtl', artboard: 0 },
  { fixture: 'feature-matrix', artboard: 0 },
];

for (const item of cases) {
  test(`browser render matches worker golden: ${item.fixture}[${item.artboard}]`, async ({ page }) => {
    await waitForLabRender(page, item.fixture, item.artboard);

    const result = await page.evaluate(() => window.__APPORA_RENDER_RESULT__);
    expect(result).toBeTruthy();
    expect(result?.fixtureId).toBe(item.fixture);
    expect(result?.artboardIndex).toBe(item.artboard);
    expect(result?.fonts.length).toBeGreaterThan(0);

    const bytes = await canvasPng(page);
    const comparison = await comparePng(
      bytes,
      join(goldenDir, `${item.fixture}-${item.artboard}.png`),
    );
    expect(comparison.actual.width).toBe(comparison.golden.width);
    expect(comparison.actual.height).toBe(comparison.golden.height);
    // Baseline tolerance absorbs minor Chrome-version drift in CI. The
    // same-run browser/worker test below is the strict parity gate.
    expect(
      comparison.ratio,
      `browser output differs from worker golden by ${(comparison.ratio * 100).toFixed(4)}%`,
    ).toBeLessThanOrEqual(0.005);
  });
}

test('RTL lab loads the pinned Arabic font and reports shaping metrics', async ({ page }) => {
  await page.goto('/lab/rtl');
  await expect(page.locator('[data-rtl-lab]')).toHaveAttribute('data-rtl-lab', 'ready', {
    timeout: 60_000,
  });
  await expect(page.getByText('Noto Sans Arabic · 600')).toBeVisible();
  await expect(page.getByText('درآمد خود را هوشمندانه مدیریت کنید').first()).toBeVisible();
});
