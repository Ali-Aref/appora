import { expect, test, type Page } from '@playwright/test';

const FAKE_PEM = `-----BEGIN PRIVATE KEY-----
MIGTAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBHkwdwIBAQQgZGFpbHkuZGVtby5r
ZXkubm90LWEtcmVhbC1hcHBsZS1rZXk=
-----END PRIVATE KEY-----`;

async function signUp(page: Page, email: string, name = 'Store Publisher') {
  await page.goto('/sign-up');
  await page.getByLabel('Your name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('correct-horse-1');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 30_000 });
}

test.describe('sprint thirteen store publishing', () => {
  test('creates, verifies and revokes a mock connection without exposing credentials', async ({
    page,
  }) => {
    await signUp(page, `sprint13-${Date.now()}@example.com`);
    await page.goto('/dashboard/publishing');
    await expect(page.getByRole('heading', { name: 'Store publishing' })).toBeVisible();

    await page.getByRole('button', { name: 'Add connection' }).click();
    await page.getByLabel('Connection name').fill('Apple test');
    await page.getByLabel('Issuer ID').fill('issuer-test-id');
    await page.getByLabel('Key ID').fill('KEY1234567');
    await page.getByLabel('API private key (.p8)').fill(FAKE_PEM);
    await page.getByRole('button', { name: 'Save connection' }).click();
    await expect(page.getByText('Apple test')).toBeVisible({ timeout: 20_000 });

    await page.getByRole('button', { name: 'Verify' }).click();
    await expect(page.getByText('Appora mock store account')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('connected').first()).toBeVisible();

    const response = await page.request.get('/api/v1/store-connections');
    expect(response.ok()).toBe(true);
    const text = await response.text();
    expect(text).not.toContain('privateKey');
    expect(text).not.toContain('credentialsCiphertext');
    expect(text).not.toContain('BEGIN PRIVATE KEY');
    const body = JSON.parse(text) as {
      connections: { id: string; storeId: string; status: string; accountLabel: string }[];
    };
    expect(body.connections[0]).toMatchObject({
      storeId: 'apple-app-store',
      status: 'connected',
    });

    const revoked = await page.request.delete(
      `/api/v1/store-connections/${body.connections[0]!.id}`,
    );
    expect(revoked.ok()).toBe(true);
    const verify = await page.request.post(
      `/api/v1/store-connections/${body.connections[0]!.id}/verify`,
    );
    expect(verify.status()).toBe(400);

    await page.goto('/dashboard/publishing');
    await expect(page.getByText('revoked').first()).toBeVisible({ timeout: 20_000 });
  });

  test('rejects publishing without a reviewed plan hash', async ({ page }) => {
    await signUp(page, `sprint13-plan-${Date.now()}@example.com`);
    const response = await page.request.post('/api/v1/publish-jobs', {
      data: {
        exportJobId: 'exp_missing',
        connectionId: 'con_missing',
        appId: 'app_missing',
        listingId: 'listing',
        listingName: 'Listing',
        targetIds: ['apple:iphone-dynamic-island-large'],
        locales: ['en-US'],
        strategy: 'merge',
        planHash: 'not-a-reviewed-plan-hash',
      },
    });
    expect([400, 404]).toContain(response.status());
  });
});
