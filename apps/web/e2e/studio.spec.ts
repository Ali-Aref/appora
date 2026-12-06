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

  test('edits text inline and zooms around the pointer', async ({ page }) => {
    await page.goto('/studio');
    const canvas = page.locator('canvas[data-studio-canvas="true"]');
    await expect(canvas).toHaveAttribute('data-rendered', 'true', { timeout: 60_000 });

    await page.getByRole('button', { name: 'Headline', exact: true }).click();
    await page.locator('[data-studio-viewport]').focus();
    await page.keyboard.press('Enter');

    const editor = page.getByLabel('Edit Headline');
    await expect(editor).toBeVisible();
    await expect(editor).toBeFocused();
    await editor.fill('Inline editing is fast');
    await expect(page.locator('#inspector-text')).toHaveValue('Inline editing is fast');
    await page.keyboard.press('Escape');
    await expect(editor).toHaveCount(0);

    const before = await canvas.boundingBox();
    expect(before).not.toBeNull();
    if (!before) return;
    const cursor = { x: before.x + before.width * 0.3, y: before.y + before.height * 0.4 };
    const logical = {
      x: (cursor.x - before.x) / (before.width / 1290),
      y: (cursor.y - before.y) / (before.height / 2796),
    };
    await page.mouse.move(cursor.x, cursor.y);
    await page.mouse.wheel(0, -300);
    await expect
      .poll(async () => (await canvas.boundingBox())?.width ?? before.width)
      .toBeGreaterThan(before.width);

    const after = await canvas.boundingBox();
    expect(after).not.toBeNull();
    if (!after) return;
    const scale = after.width / 1290;
    expect(Math.abs(after.x - (cursor.x - logical.x * scale))).toBeLessThan(3);
    expect(Math.abs(after.y - (cursor.y - logical.y * (after.height / 2796)))).toBeLessThan(3);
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

test.describe('sprint 03 editor', () => {
  test('adds layers, groups a multi-selection and undoes the group', async ({ page }) => {
    await page.goto('/studio');
    await expect(page.locator('canvas[data-studio-canvas="true"]')).toHaveAttribute(
      'data-rendered',
      'true',
      { timeout: 60_000 },
    );

    await page.getByRole('button', { name: 'Add layer', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Text', exact: true }).click();
    await expect(page.getByLabel('Content')).toBeVisible();

    await page.getByRole('button', { name: 'Add layer', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Rectangle', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Rectangle', exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Text', exact: true }).click();
    await page
      .getByRole('button', { name: 'Rectangle', exact: true })
      .click({ modifiers: ['Shift'] });
    await page.getByRole('button', { name: 'Group selected layers' }).click();
    await expect(page.getByRole('button', { name: 'Group', exact: true })).toBeVisible();

    await page.keyboard.press('Control+z');
    await expect(page.getByRole('button', { name: 'Group', exact: true })).toHaveCount(0);
  });

  test('renames, duplicates and deletes a layer from the layer tree', async ({ page }) => {
    await page.goto('/studio');
    await expect(page.locator('canvas[data-studio-canvas="true"]')).toHaveAttribute(
      'data-rendered',
      'true',
      { timeout: 60_000 },
    );

    await page.getByRole('button', { name: 'Actions for Headline' }).click();
    await page.getByRole('menuitem', { name: 'Rename' }).click();
    const input = page.getByLabel('Rename layer');
    await input.fill('Hero headline');
    await input.press('Enter');
    await expect(page.getByRole('button', { name: 'Hero headline', exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Actions for Hero headline' }).click();
    await page.getByRole('menuitem', { name: 'Duplicate' }).click();
    await expect(
      page.getByRole('button', { name: 'Hero headline copy', exact: true }),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Actions for Hero headline copy' }).click();
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    await expect(page.getByRole('button', { name: 'Hero headline copy', exact: true })).toHaveCount(
      0,
    );
  });

  test('resizes and rotates a selected layer with handles', async ({ page }) => {
    await page.goto('/studio');
    const canvas = page.locator('canvas[data-studio-canvas="true"]');
    await expect(canvas).toHaveAttribute('data-rendered', 'true', { timeout: 60_000 });

    await page.getByRole('button', { name: 'Headline', exact: true }).click();
    const width = page.locator('#inspector-width');
    const rotation = page.locator('#inspector-rotation');
    const beforeWidth = Number(await width.inputValue());
    const beforeRotation = Number(await rotation.inputValue());

    const corner = page.locator('[data-studio-handle="se"]');
    const cornerBox = await corner.boundingBox();
    expect(cornerBox).not.toBeNull();
    if (!cornerBox) return;
    await page.mouse.move(cornerBox.x + cornerBox.width / 2, cornerBox.y + cornerBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(cornerBox.x + 90, cornerBox.y + 50, { steps: 8 });
    await page.mouse.up();
    expect(Number(await width.inputValue())).toBeGreaterThan(beforeWidth);

    const rotate = page.locator('[data-studio-handle="rotate"]');
    const rotateBox = await rotate.boundingBox();
    expect(rotateBox).not.toBeNull();
    if (!rotateBox) return;
    await page.mouse.move(rotateBox.x + rotateBox.width / 2, rotateBox.y + rotateBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(rotateBox.x + 120, rotateBox.y + 60, { steps: 8 });
    await page.mouse.up();
    expect(Number(await rotation.inputValue())).not.toBe(beforeRotation);
  });

  test('adds a guide from the ruler and removes it by double-click', async ({ page }) => {
    await page.goto('/studio');
    await expect(page.locator('canvas[data-studio-canvas="true"]')).toHaveAttribute(
      'data-rendered',
      'true',
      { timeout: 60_000 },
    );

    const topRuler = page.locator('[title="Click to add a vertical guide"]');
    const box = await topRuler.boundingBox();
    expect(box).not.toBeNull();
    if (!box) return;
    await page.mouse.click(box.x + 220, box.y + box.height / 2);
    const guide = page.getByRole('separator', { name: 'Vertical guide' });
    await expect(guide).toHaveCount(1);
    await guide.dblclick();
    await expect(guide).toHaveCount(0);
  });
});

test.describe('sprint 05 responsive devices', () => {
  test('changes frame and preset without losing the capture and manages variant overrides', async ({
    page,
  }) => {
    await page.goto('/studio');
    await expect(page.locator('canvas[data-studio-canvas="true"]')).toHaveAttribute(
      'data-rendered',
      'true',
      { timeout: 60_000 },
    );

    await page.getByRole('button', { name: 'Phone frame', exact: true }).click();
    const capture = page.locator('#inspector-capture');
    const captureBefore = await capture.inputValue();

    await page.locator('#inspector-device').selectOption('phone-pro-67-frameless');
    await expect(capture).toHaveValue(captureBefore);

    await page.getByRole('button', { name: 'Devices', exact: true }).click();
    await page.getByLabel('Artboard device preset').selectOption('android-phone');
    await page.getByRole('button', { name: 'Layers', exact: true }).click();
    await page.getByRole('button', { name: 'Phone frame', exact: true }).click();
    await expect(page.locator('#inspector-capture')).toHaveValue(captureBefore);
    await expect(page.locator('#inspector-device')).toHaveValue('android-phone-68');

    await page.getByRole('button', { name: 'Devices', exact: true }).click();
    await page.getByRole('button', { name: 'iPad Pro 12.9"', exact: true }).click();
    await expect(page.getByRole('img', { name: 'iPad Pro 12.9" preview' })).toBeVisible();

    await page.getByRole('button', { name: 'Layers', exact: true }).click();
    await page.getByRole('button', { name: 'Headline', exact: true }).click();
    await page.getByLabel('Variant Font size').fill('72');
    await expect(page.getByText('Font size · overridden')).toBeVisible();
    await page.getByRole('button', { name: 'Reset Font size override' }).click();
    await expect(page.getByText('Font size · inherited')).toBeVisible();
  });

  test('flags a required capture slot that has no asset', async ({ page }) => {
    await page.goto('/studio');
    await expect(page.locator('canvas[data-studio-canvas="true"]')).toHaveAttribute(
      'data-rendered',
      'true',
      { timeout: 60_000 },
    );
    await page.getByLabel('Fixture').selectOption('responsive');
    await page.getByRole('button', { name: 'Devices', exact: true }).click();
    await expect(
      page.getByText('Android tablet capture (missing on purpose)', { exact: true }),
    ).toBeVisible();
    await expect(page.getByText(/has no capture assigned/)).toBeVisible();
  });
});

test.describe('sprint 04 artboard sets', () => {
  test('builds a six-screen set, maps one capture and duplicates a screen', async ({ page }) => {
    await page.goto('/studio');
    await expect(page.locator('canvas[data-studio-canvas="true"]')).toHaveAttribute(
      'data-rendered',
      'true',
      { timeout: 60_000 },
    );

    for (let index = 0; index < 5; index += 1) {
      await page.getByRole('button', { name: 'Add artboard', exact: true }).click();
    }
    const artboards = page.getByRole('button', { name: /^Artboard \d+:/ });
    await expect(artboards).toHaveCount(6);

    await page.getByRole('button', { name: 'Assets' }).click();
    const captures = page.getByLabel(/^Capture for /);
    await expect(captures).toHaveCount(6);
    const firstValue = await captures.nth(0).inputValue();
    await captures.nth(1).selectOption('decor-orb-2048');
    await expect(captures.nth(0)).toHaveValue(firstValue);

    await page.getByRole('button', { name: 'Layers' }).click();
    await page.getByRole('button', { name: /^Artboard 2:/ }).click();
    await page.getByRole('button', { name: 'Duplicate artboard' }).click();
    await expect(artboards).toHaveCount(7);
    await page.getByRole('button', { name: 'Move artboard left' }).click();
    await expect(artboards).toHaveCount(7);
  });

  test('configures panorama shared layers and fit-all presentation mode', async ({ page }) => {
    await page.goto('/studio');
    await expect(page.locator('canvas[data-studio-canvas="true"]')).toHaveAttribute(
      'data-rendered',
      'true',
      { timeout: 60_000 },
    );

    await page.getByRole('button', { name: 'Panorama', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Panorama', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await page.getByRole('button', { name: 'Add artboard', exact: true }).click();
    await page.getByRole('button', { name: 'Add artboard', exact: true }).click();
    await page.getByRole('button', { name: 'Add shared background' }).click();
    await expect(page.getByRole('button', { name: 'Set background', exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Presentation mode' }).click();
    await expect(page.getByText('Panorama', { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /^Edit / })).toHaveCount(3);
    await page.getByRole('button', { name: 'Exit presentation' }).click();
    await expect(page.getByRole('button', { name: 'Presentation mode' })).toBeVisible();
  });

  test('exports every artboard as an ordered ZIP', async ({ page }) => {
    await page.goto('/studio');
    await expect(page.locator('canvas[data-studio-canvas="true"]')).toHaveAttribute(
      'data-rendered',
      'true',
      { timeout: 60_000 },
    );
    await page.getByRole('button', { name: 'Add artboard', exact: true }).click();

    await page.getByRole('button', { name: /Export/ }).click();
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('menuitem', { name: /Download all 2 screens/ }).click();
    const download = await downloadPromise;
    const path = await download.path();
    expect(path).toBeTruthy();
    const bytes = new Uint8Array(await (await import('node:fs/promises')).readFile(path!));
    const view = new DataView(bytes.buffer);
    const decoder = new TextDecoder();
    const names: string[] = [];
    let offset = 0;
    while (offset + 30 <= bytes.length && view.getUint32(offset, true) === 0x04034b50) {
      const nameLength = view.getUint16(offset + 26, true);
      const size = view.getUint32(offset + 18, true);
      names.push(decoder.decode(bytes.slice(offset + 30, offset + 30 + nameLength)));
      offset += 30 + nameLength + size;
    }
    expect(names).toHaveLength(2);
    expect(names[0]).toMatch(/-01-/);
    expect(names[1]).toMatch(/-02-/);
  });
});
