import { describe, expect, it } from 'vitest';
import {
  buildPublishPlan,
  checksumMatchesFile,
  createMockStoreAdapter,
  displayTypeFor,
  hashPublishPlan,
  remoteGroupsFromPlan,
  targetForDisplayType,
  type PublishFileSnapshot,
  type PublishPlanInput,
  type RemoteInventory,
} from '../src';

function file(overrides: Partial<PublishFileSnapshot> = {}): PublishFileSnapshot {
  return {
    path: 'apple-app-store/en-US/apple-iphone-dynamic-island-large/01-screen.png',
    order: 1,
    targetId: 'apple:iphone-dynamic-island-large',
    deviceClass: 'phone',
    storeId: 'apple-app-store',
    locale: 'en-US',
    storeLocale: 'en-US',
    artboardId: 'art_1',
    artboardName: 'Screen 1',
    width: 1320,
    height: 2868,
    format: 'png',
    bytes: 1000,
    sha256: 'sha-a',
    md5: 'md5-a',
    ...overrides,
  };
}

function inventory(overrides: Partial<RemoteInventory> = {}): RemoteInventory {
  return {
    storeId: 'apple-app-store',
    remoteAppId: 'remote-app',
    remoteAppName: 'Remote App',
    listingId: 'version-1',
    listingName: '1.0',
    fetchedAt: new Date().toISOString(),
    groups: [],
    ...overrides,
  };
}

function input(overrides: Partial<PublishPlanInput> = {}): PublishPlanInput {
  return {
    exportJobId: 'exp_1',
    exportSnapshot: {
      revisionId: 'rev_1',
      revision: 4,
      releaseId: 'rel_1',
      releaseVersion: '1.0',
      zipChecksum: 'zip-sha',
      projectName: 'Ledger',
    },
    files: [file()],
    connectionId: 'conn_1',
    storeId: 'apple-app-store',
    localAppId: 'app_1',
    localAppName: 'Ledger',
    listing: {
      remoteAppId: 'remote-app',
      remoteAppName: 'Remote App',
      listingId: 'version-1',
      listingName: '1.0',
    },
    targetIds: ['apple:iphone-dynamic-island-large'],
    locales: ['en-US'],
    strategy: 'merge',
    inventory: inventory(),
    ...overrides,
  };
}

describe('publish plan', () => {
  it('maps store targets to current display types', () => {
    expect(displayTypeFor('apple-app-store', 'apple:iphone-dynamic-island-large')).toBe(
      'APP_IPHONE_67',
    );
    expect(displayTypeFor('google-play', 'google:phone')).toBe('phoneScreenshots');
    expect(targetForDisplayType('apple-app-store', 'APP_IPAD_PRO_3GEN_129')).toEqual({
      targetId: 'apple:ipad-13',
      deviceClass: 'tablet',
    });
  });

  it('adds missing screenshots in merge mode without deleting remote files', () => {
    const plan = buildPublishPlan(input());
    expect(plan.blockers).toEqual([]);
    expect(plan.counts.add).toBe(1);
    expect(plan.counts.delete).toBe(0);
    expect(plan.reversible).toBe(true);
    expect(plan.operations[0]?.action).toBe('add');
    expect(plan.planHash).toHaveLength(64);
  });

  it('recognises identical files using Apple MD5 or SHA-256 digests', () => {
    const plan = buildPublishPlan(
      input({
        inventory: inventory({
          groups: [
            {
              key: 'apple:iphone-dynamic-island-large::en-US',
              targetId: 'apple:iphone-dynamic-island-large',
              deviceClass: 'phone',
              displayType: 'APP_IPHONE_67',
              storeLocale: 'en-US',
              remoteGroupId: 'set-1',
              screenshots: [{ id: 'shot-1', order: 0, checksum: 'md5-a' }],
            },
          ],
        }),
      }),
    );
    expect(plan.counts.unchanged).toBe(1);
    expect(plan.counts.total).toBe(0);
    expect(plan.reversible).toBe(true);
    expect(checksumMatchesFile(file(), 'md5-a')).toBe(true);
  });

  it('replaces the reviewed group in replace mode and warns about rollback', () => {
    const plan = buildPublishPlan(
      input({
        strategy: 'replace',
        inventory: inventory({
          groups: [
            {
              key: 'apple:iphone-dynamic-island-large::en-US',
              targetId: 'apple:iphone-dynamic-island-large',
              deviceClass: 'phone',
              displayType: 'APP_IPHONE_67',
              storeLocale: 'en-US',
              remoteGroupId: 'set-1',
              screenshots: [
                { id: 'shot-old', order: 0, checksum: 'old' },
                { id: 'shot-extra', order: 1, checksum: 'extra' },
              ],
            },
          ],
        }),
      }),
    );
    expect(plan.counts.delete).toBe(2);
    expect(plan.counts.replace).toBe(1);
    expect(plan.reversible).toBe(false);
    expect(plan.warnings.join(' ')).toContain('cannot roll back');
    expect(plan.operations.filter((operation) => operation.action === 'delete')).toHaveLength(2);
  });

  it('blocks unsupported feature graphics and scopes with no exported file', () => {
    const appleFeature = buildPublishPlan(
      input({ targetIds: ['google:feature-graphic'], locales: ['de-DE'] }),
    );
    expect(appleFeature.blockers.join(' ')).toContain('Feature graphics');

    const missingLocale = buildPublishPlan(input({ locales: ['de-DE', 'fr-FR'] }));
    expect(missingLocale.blockers.join(' ')).toContain('no file');
    expect(missingLocale.blockers.join(' ')).toContain('de-DE');
  });

  it('produces a stable hash that changes with the reviewed scope', () => {
    const first = buildPublishPlan(input());
    const second = buildPublishPlan(input({ createdAt: first.createdAt }));
    const changed = buildPublishPlan(input({ strategy: 'replace' }));
    expect(second.planHash).toBe(first.planHash);
    expect(changed.planHash).not.toBe(first.planHash);
    const { planHash: _hash, ...withoutHash } = first;
    expect(hashPublishPlan(withoutHash)).toBe(first.planHash);
  });
});

describe('mock adapter', () => {
  it('publishes a plan and projects the resulting remote order', async () => {
    const plan = buildPublishPlan(input());
    const adapter = createMockStoreAdapter({ storeId: 'apple-app-store' });
    const result = await adapter.publish(plan, async () => new Uint8Array([1, 2, 3]));
    expect(result.error).toBeUndefined();
    expect(result.operations.every((operation) => operation.status !== 'failed')).toBe(true);
    const groups = remoteGroupsFromPlan(plan, result.operations);
    expect(groups[0]?.screenshots[0]?.checksum).toBe('sha-a');
  });

  it('reports a partial failure and a rate limit without inventing successes', async () => {
    const first = buildPublishPlan(
      input({
        files: [file(), file({ path: 'second.png', order: 2, sha256: 'sha-b', md5: 'md5-b' })],
      }),
    );
    const failing = createMockStoreAdapter({
      storeId: 'apple-app-store',
      failPaths: ['second.png'],
    });
    const failed = await failing.publish(first, async () => new Uint8Array([1]));
    expect(failed.error).toContain('second.png');
    expect(failed.operations.some((operation) => operation.status === 'failed')).toBe(true);

    const limited = createMockStoreAdapter({
      storeId: 'apple-app-store',
      rateLimitAfter: 0,
      retryAfterSeconds: 7,
    });
    const rate = await limited.publish(first, async () => new Uint8Array([1]));
    expect(rate.rateLimited).toBe(true);
    expect(rate.retryAfterSeconds).toBe(7);
  });
});
