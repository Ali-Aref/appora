import { expect, test } from '@playwright/test';

test.describe('sprint eleven production hardening', () => {
  test('health endpoint and security headers are present', async ({ page }) => {
    const response = await page.request.get('/api/health');
    expect(response.ok()).toBeTruthy();
    const body = (await response.json()) as {
      status: string;
      checks: { database: string; storage: string };
    };
    expect(body.status).toBe('ok');
    expect(body.checks.database).toBe('ok');
    expect(body.checks.storage).toBe('ok');

    const home = await page.request.get('/');
    const headers = home.headers();
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
  });

  test('cross-origin API mutations are rejected before authentication', async ({ page }) => {
    const response = await page.request.post('/api/v1/ai/headlines', {
      headers: {
        origin: 'https://attacker.example',
        'content-type': 'application/json',
      },
      data: { workspaceId: 'ws_missing' },
    });
    expect(response.status()).toBe(403);
    const body = await response.json();
    expect(body.error.code).toBe('CROSS_ORIGIN_REQUEST');
  });

  test('public pages expose keyboard and dialog accessibility landmarks', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Skip to content' })).toHaveCount(1);
    await expect(page.locator('#main-content')).toHaveCount(1);
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  });

  test('unauthenticated admin APIs do not leak data', async ({ page }) => {
    const response = await page.request.get('/api/v1/admin/queues');
    expect([401, 404]).toContain(response.status());
  });
});
