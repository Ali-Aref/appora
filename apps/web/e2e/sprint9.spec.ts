import { expect, test, type Browser, type Page } from '@playwright/test';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

async function signUp(page: Page, email: string, name: string) {
  await page.goto('/sign-up');
  await page.getByLabel('Your name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('correct-horse-1');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 30_000 });
}

async function createApp(page: Page, name: string) {
  await page.getByRole('button', { name: 'New app' }).first().click();
  await page.getByLabel('App name').fill(name);
  await page.getByRole('button', { name: 'Create app' }).click();
  await expect(page).toHaveURL(/\/dashboard\/apps\/app_/, { timeout: 30_000 });
}

async function createProject(page: Page, name: string) {
  await page.getByRole('button', { name: 'New project' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Project name').fill(name);
  await dialog.getByRole('button', { name: 'Create project' }).click();
  await expect(page).toHaveURL(/\/dashboard\/projects\/prj_/, { timeout: 60_000 });
  return page.url().split('/').pop()!;
}

test.describe('sprint nine release workflow', () => {
  test('duplicates a release, replaces one semantic capture, compares and restores history', async ({
    page,
  }) => {
    await signUp(page, `sprint9-${Date.now()}@example.com`, 'Release User');
    await createApp(page, 'Atlas Nine');
    const projectId = await createProject(page, 'Sprint Nine launch');

    await expect(page.getByRole('heading', { name: 'Sprint Nine launch' })).toBeVisible();
    await page.getByRole('button', { name: /Duplicate as 1\.1/ }).click();
    await expect(page.getByText('Release duplicated')).toBeVisible({ timeout: 20_000 });

    const releasesResponse = await page.request.get(
      `/api/v1/projects/${projectId}/releases?includeArchived=true`,
    );
    expect(releasesResponse.ok()).toBeTruthy();
    const releasesBody = (await releasesResponse.json()) as {
      releases: { id: string; version: string; name: string }[];
    };
    const release10 = releasesBody.releases.find((release) => release.version === '1.0')!;
    const release11 = releasesBody.releases.find((release) => release.version === '1.1')!;
    expect(release10).toBeTruthy();
    expect(release11).toBeTruthy();

    await page.goto(`/studio/${projectId}?release=${release11.id}`);
    await expect(page.locator('canvas[data-studio-canvas="true"]')).toHaveAttribute(
      'data-rendered',
      'true',
      { timeout: 60_000 },
    );
    await page.getByRole('button', { name: 'Assets', exact: true }).click();
    const rail = page.locator('aside');
    await rail
      .getByLabel('Upload captures')
      .setInputFiles('packages/test-fixtures/assets/capture-phone-activity.png');
    await expect(page.getByText('Capture uploaded')).toBeVisible({ timeout: 30_000 });

    const replacement = rail.getByLabel('Replacement capture');
    await replacement.selectOption({ label: 'capture-phone-activity.png' });
    await rail.getByRole('button', { name: /Impact preview/ }).click();
    await expect(rail.getByText(/1 artboards/)).toBeVisible();
    await rail.getByRole('button', { name: /^Replace$/ }).click();
    await expect(page.getByText('Capture replaced')).toBeVisible({ timeout: 30_000 });

    const doc10 = (await (
      await page.request.get(`/api/v1/releases/${release10.id}/document`)
    ).json()) as { document: { captureSlots: { semanticKey?: string; assetIds: string[] }[] } };
    const doc11 = (await (
      await page.request.get(`/api/v1/releases/${release11.id}/document`)
    ).json()) as { document: { captureSlots: { semanticKey?: string; assetIds: string[] }[] } };
    const slot10 = doc10.document.captureSlots.find((slot) => slot.semanticKey === 'dashboard')!;
    const slot11 = doc11.document.captureSlots.find((slot) => slot.semanticKey === 'dashboard')!;
    expect(slot10.assetIds).not.toEqual(slot11.assetIds);

    // Restore the original revision as a new revision in 1.1.
    const restoreResponse = await page.request.post(
      `/api/v1/releases/${release11.id}/revisions/restore`,
      { data: { revision: 0 } },
    );
    expect(restoreResponse.ok()).toBeTruthy();
    const restored = (await restoreResponse.json()) as { revision: number; restoredFrom: number };
    expect(restored.restoredFrom).toBe(0);

    const timeline = (await (
      await page.request.get(`/api/v1/releases/${release11.id}/revisions`)
    ).json()) as { revisions: { revision: number }[] };
    expect(timeline.revisions.length).toBeGreaterThanOrEqual(3);
    expect(timeline.revisions[0]!.revision).toBe(restored.revision);

    await page.goto(`/dashboard/projects/${projectId}`);
    await expect(page.getByText('Export history')).toBeVisible();
    await expect(page.getByText('Releases', { exact: true })).toBeVisible();
  });
});

test.describe('sprint nine local-only projects', () => {
  test('creates and exports a local ZIP, round-trips a bundle and rejects a corrupt archive', async ({
    browser,
    page,
  }: {
    browser: Browser;
    page: Page;
  }) => {
    const name = `Confidential ${Date.now()}`;
    await page.goto('/local');
    await page.getByLabel('Project name').fill(name);
    await page.getByRole('button', { name: 'Create local project' }).click();
    await expect(page).toHaveURL(/\/local\/loc_/, { timeout: 30_000 });
    await expect(page.locator('canvas[data-studio-canvas="true"]')).toHaveAttribute(
      'data-rendered',
      'true',
      { timeout: 60_000 },
    );

    await page
      .getByRole('button', { name: /^Export/ })
      .first()
      .click();
    await page.getByRole('menuitem', { name: /Validate, preview & export ZIP/ }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Local-only export')).toBeVisible();
    const downloadPromise = page.waitForEvent('download');
    await dialog.getByRole('button', { name: /^Export \d+ files$/ }).click();
    const zip = await downloadPromise;
    expect(zip.suggestedFilename()).toMatch(/\.zip$/);
    await expect(page.getByText('Local export ready')).toBeVisible({ timeout: 60_000 });

    await page.goto('/local');
    const row = page.locator('div').filter({ hasText: name }).first();
    const bundleDownload = page.waitForEvent('download');
    await row.getByRole('button', { name: 'Bundle' }).click();
    const bundle = await bundleDownload;
    const directory = await mkdtemp(join(tmpdir(), 'appora-bundle-'));
    const bundlePath = join(directory, 'project.appora.zip');
    await bundle.saveAs(bundlePath);

    // A fresh profile imports the bundle and reproduces the local project.
    const context = await browser.newContext();
    const fresh = await context.newPage();
    await fresh.goto('/local');
    await fresh.getByLabel('Import portable bundle').setInputFiles(bundlePath);
    await expect(fresh.getByText('Bundle imported')).toBeVisible({ timeout: 30_000 });
    await expect(fresh.getByText(name)).toBeVisible();
    await fresh.getByRole('link', { name: 'Open' }).first().click();
    await expect(fresh).toHaveURL(/\/local\/loc_/);
    await expect(fresh.locator('canvas[data-studio-canvas="true"]')).toHaveAttribute(
      'data-rendered',
      'true',
      { timeout: 60_000 },
    );

    // A corrupt archive is rejected before it touches storage.
    await fresh.goto('/local');
    await fresh.getByLabel('Import portable bundle').setInputFiles({
      name: 'corrupt.appora.zip',
      mimeType: 'application/zip',
      buffer: Buffer.from('not a real bundle'),
    });
    await expect(fresh.getByRole('alert')).toContainText(/ZIP|bundle/i);
    await context.close();
  });
});
