import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';
import { PNG } from 'pngjs';

const capturePath = path.resolve(
  process.cwd(),
  '../../packages/test-fixtures/assets/capture-phone-activity.png',
);

async function signUp(page: Page, email: string, name = 'Sprint User') {
  await page.goto('/sign-up');
  await page.getByLabel('Your name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('correct-horse-1');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 30_000 });
}

test.describe('workspace vertical slice', () => {
  test('creates an account, app and project, uploads a capture, edits and exports persisted PNG', async ({
    page,
  }) => {
    const email = `sprint2-${Date.now()}@example.com`;
    await signUp(page, email, 'Sprint Two');

    await expect(page.getByRole('heading', { name: /Sprint's workspace/ })).toBeVisible();

    await page.getByRole('button', { name: 'New app' }).first().click();
    await page.getByLabel('App name').fill('Atlas');
    await page.getByLabel('Category').fill('Productivity');
    await page.getByRole('button', { name: 'Create app' }).click();
    await expect(page).toHaveURL(/\/dashboard\/apps\/app_/, { timeout: 30_000 });

    await page.getByRole('button', { name: 'New project' }).first().click();
    await page.getByLabel('Project name').fill('Launch');
    await page.getByRole('button', { name: 'Create project' }).click();
    await expect(page).toHaveURL(/\/dashboard\/projects\/prj_/, { timeout: 30_000 });
    const projectId = new URL(page.url()).pathname.split('/').pop()!;

    await page.getByRole('link', { name: /Open studio/ }).click();
    const canvas = page.locator('canvas[data-studio-canvas="true"]');
    await expect(canvas).toHaveAttribute('data-rendered', 'true', { timeout: 60_000 });

    await page.getByRole('button', { name: 'Headline', exact: true }).click();
    await page.getByLabel('Content').fill('A sprint two headline');
    await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible({ timeout: 20_000 });

    await page.getByRole('button', { name: 'Assets', exact: true }).click();
    const fileInput = page.getByLabel('Upload capture');
    await fileInput.setInputFiles(capturePath);
    await expect(page.getByText('Capture uploaded')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible({ timeout: 20_000 });

    await page.getByRole('button', { name: /Export/ }).click();
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('menuitem', { name: /Download PNG/ }).click();
    const download = await downloadPromise;
    const downloaded = await download.path();
    expect(downloaded).toBeTruthy();
    const png = PNG.sync.read(await (await import('node:fs/promises')).readFile(downloaded!));
    expect(png.width).toBe(1290);
    expect(png.height).toBe(2796);
    expect(png.data.some((value, index) => index % 4 !== 3 && value !== 0)).toBe(true);

    await page.reload();
    await expect(page.locator('canvas[data-studio-canvas="true"]')).toHaveAttribute(
      'data-rendered',
      'true',
      { timeout: 60_000 },
    );
    await page.getByRole('button', { name: 'Headline', exact: true }).click();
    await expect(page.getByLabel('Content')).toHaveValue('A sprint two headline');

    const projectResponse = await page.request.get(`/api/v1/projects/${projectId}`);
    expect(projectResponse.ok()).toBe(true);
    const projectBody = (await projectResponse.json()) as {
      release: { id: string };
      revision: { revision: number };
    };

    const stale = await page.request.put(
      `/api/v1/releases/${projectBody.release.id}/document`,
      {
        data: {
          baseRevision: projectBody.revision.revision + 50,
          document: (await (
            await page.request.get(`/api/v1/releases/${projectBody.release.id}/document`)
          ).json()).document,
        },
      },
    );
    expect(stale.status()).toBe(409);
    const staleBody = await stale.json();
    expect(staleBody.error.code).toBe('CONFLICT');
  });

  test('denies cross-workspace access by ID and protects dashboard routes', async ({ page, browser }) => {
    const emailA = `owner-${Date.now()}@example.com`;
    await signUp(page, emailA, 'Owner A');
    await page.getByRole('button', { name: 'New app' }).first().click();
    await page.getByLabel('App name').fill('Private Atlas');
    await page.getByRole('button', { name: 'Create app' }).click();
    await expect(page).toHaveURL(/\/dashboard\/apps\/app_/);
    await page.getByRole('button', { name: 'New project' }).first().click();
    await page.getByLabel('Project name').fill('Private Launch');
    await page.getByRole('button', { name: 'Create project' }).click();
    await expect(page).toHaveURL(/\/dashboard\/projects\/prj_/);
    const projectId = new URL(page.url()).pathname.split('/').pop()!;

    const detail = (await (await page.request.get(`/api/v1/projects/${projectId}`)).json()) as {
      release: { id: string };
    };
    const assets = (await (
      await page.request.get(`/api/v1/assets?projectId=${projectId}`)
    ).json()) as { assets: Array<{ id: string; contentUrl: string; thumbnailUrl: string }> };
    expect(assets.assets.length).toBeGreaterThan(0);

    const contextB = await browser.newContext();
    const pageB = await contextB.newPage();
    await signUp(pageB, `intruder-${Date.now()}@example.com`, 'Intruder B');

    const attempts = [
      await pageB.request.get(`/api/v1/projects/${projectId}`),
      await pageB.request.get(`/api/v1/releases/${detail.release.id}/document`),
      await pageB.request.get(`/api/v1/assets/${assets.assets[0]!.id}`),
      await pageB.request.get(assets.assets[0]!.contentUrl),
      await pageB.request.get(assets.assets[0]!.thumbnailUrl),
    ];
    for (const attempt of attempts) {
      expect(attempt.status()).toBe(404);
    }

    await contextB.close();

    await page.goto('/dashboard');
    await page.getByRole('button', { name: /Owner A/ }).click();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL('/');
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/sign-in/);
  });

  test('validates uploads and supports rename, duplicate and delete operations', async ({ page }) => {
    await signUp(page, `operations-${Date.now()}@example.com`, 'Ops User');
    const workspaces = (await (await page.request.get('/api/v1/workspaces')).json()) as {
      workspaces: Array<{ id: string }>;
    };
    const workspaceId = workspaces.workspaces[0]!.id;

    const appResponse = await page.request.post(`/api/v1/apps?workspaceId=${workspaceId}`, {
      data: { name: 'Operations App', platform: 'ios' },
    });
    expect(appResponse.status()).toBe(201);
    const app = (await appResponse.json()) as { app: { id: string } };

    const projectResponse = await page.request.post(
      `/api/v1/projects?workspaceId=${workspaceId}`,
      { data: { appId: app.app.id, name: 'Operations Project' } },
    );
    expect(projectResponse.status()).toBe(201);
    const project = (await projectResponse.json()) as { project: { projectId: string } };
    const projectId = project.project.projectId;

    const malformed = await page.request.post('/api/v1/assets', {
      multipart: {
        workspaceId,
        projectId,
        file: {
          name: 'not-an-image.png',
          mimeType: 'image/png',
          buffer: Buffer.from('this is not a PNG signature'),
        },
      },
    });
    expect(malformed.status()).toBe(400);
    expect((await malformed.json()).error.message).toContain('PNG');

    const uploadBytes = await (await import('node:fs/promises')).readFile(capturePath);
    const uploaded = await page.request.post('/api/v1/assets', {
      multipart: {
        workspaceId,
        projectId,
        file: { name: 'real-capture.png', mimeType: 'image/png', buffer: uploadBytes },
      },
    });
    expect(uploaded.status()).toBe(201);

    const assetsBody = (await (
      await page.request.get(`/api/v1/assets?projectId=${projectId}`)
    ).json()) as { assets: Array<{ id: string; kind: string }> };
    const starter = assetsBody.assets.find((asset) => asset.kind === 'starter');
    expect(starter).toBeTruthy();
    const referencedDelete = await page.request.delete(`/api/v1/assets/${starter!.id}`);
    expect(referencedDelete.status()).toBe(409);

    const renamed = await page.request.patch(`/api/v1/projects/${projectId}`, {
      data: { name: 'Renamed Operations Project' },
    });
    expect(renamed.status()).toBe(200);

    const duplicated = await page.request.post(`/api/v1/projects/${projectId}/duplicate`);
    expect(duplicated.status()).toBe(201);
    const duplicate = (await duplicated.json()) as { projectId: string };
    expect(duplicate.projectId).not.toBe(projectId);
    const duplicateDetail = await page.request.get(`/api/v1/projects/${duplicate.projectId}`);
    expect(duplicateDetail.status()).toBe(200);
    const deletedDuplicate = await page.request.delete(`/api/v1/projects/${duplicate.projectId}`);
    expect(deletedDuplicate.status()).toBe(204);

    const renamedApp = await page.request.patch(`/api/v1/apps/${app.app.id}`, {
      data: { name: 'Renamed Operations App' },
    });
    expect(renamedApp.status()).toBe(200);

    const duplicatedApp = await page.request.post(`/api/v1/apps/${app.app.id}/duplicate`);
    expect(duplicatedApp.status()).toBe(201);
    const duplicateApp = (await duplicatedApp.json()) as { appId: string };
    const deletedApp = await page.request.delete(`/api/v1/apps/${duplicateApp.appId}`);
    expect(deletedApp.status()).toBe(204);

    const deletedProject = await page.request.delete(`/api/v1/projects/${projectId}`);
    expect(deletedProject.status()).toBe(204);
  });
});
