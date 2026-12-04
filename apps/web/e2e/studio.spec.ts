import { expect, test } from '@playwright/test';
import { PNG } from 'pngjs';

test.describe('studio prototype', () => {
  test('renders, edits text, undoes and exports an exact-size PNG', async ({ page }) => {
    await page.goto('/studio');
    const canvas = page.locator('canvas[data-studio-canvas="true"]');
    await expect(canvas).toHaveAttribute('data-rendered', 'true', { timeout: 60_000 });

    await page.getByRole('button', { name: 'Headline', exact: true }).click();
    const content = page.getByLabel('Content');
    await expect(content).toBeVisible();
    await content.fill('A new headline for the renderer');

    await page.getByRole('button', { name: /Undo Edit text/ }).click();
    await expect(content).toHaveValue('Train smarter.\nRecover faster.');

    await page.getByRole('button', { name: /Redo Edit text/ }).click();
    await expect(content).toHaveValue('A new headline for the renderer');

    await page.getByRole('button', { name: /Export/ }).click();
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('menuitem', { name: /Download PNG/ }).click();
    const download = await downloadPromise;
    const path = await download.path();
    expect(path).toBeTruthy();
    const png = PNG.sync.read(await (await import('node:fs/promises')).readFile(path!));
    expect(png.width).toBe(1290);
    expect(png.height).toBe(2796);
  });

  test('moves a selected layer with a drag transaction and keyboard nudges', async ({ page }) => {
    await page.goto('/studio');
    const canvas = page.locator('canvas[data-studio-canvas="true"]');
    await expect(canvas).toHaveAttribute('data-rendered', 'true', { timeout: 60_000 });

    await page.getByRole('button', { name: 'Phone frame', exact: true }).click();
    const xInput = page.locator('#inspector-x');
    const before = Number(await xInput.inputValue());

    await canvas.focus();
    await page.keyboard.press('ArrowRight');
    await expect(xInput).toHaveValue(String(before + 1));

    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    if (!box) return;
    // Drag from the phone frame centre (logical 645, 980 within the 1290-wide artboard).
    const startX = box.x + (645 / 1290) * box.width;
    const startY = box.y + (980 / 2796) * box.height;
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + 30, startY + 18, { steps: 6 });
    await page.mouse.up();

    const moved = Number(await xInput.inputValue());
    expect(moved).toBeGreaterThan(before + 1);
  });

  test('switches artboards and fixture without stale canvas state', async ({ page }) => {
    await page.goto('/studio');
    await expect(page.locator('canvas[data-studio-canvas="true"]')).toHaveAttribute(
      'data-rendered',
      'true',
      { timeout: 60_000 },
    );

    await page.getByLabel('Fixture').selectOption('panorama');
    await expect(page.getByRole('button', { name: /Panorama slice 2/ })).toBeVisible();
    await page.getByRole('button', { name: /Panorama slice 2/ }).click();
    await expect(page.locator('canvas[data-studio-canvas="true"]')).toHaveAttribute(
      'data-rendered',
      'true',
      { timeout: 60_000 },
    );
    await expect(page.getByText('1290 × 2796').first()).toBeVisible();
  });
});
