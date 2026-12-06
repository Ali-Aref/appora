import { remoteGroupsFromPlan } from '../plan';
import type {
  PublishPlan,
  AdapterPublishResult,
  AdapterVerifyResult,
  PublishFileLoader,
  PublishProgress,
  RemoteAppSummary,
  RemoteGroup,
  RemoteInventory,
  RemoteListingRef,
  RemoteListingSummary,
  StoreId,
  StorePublishAdapter,
} from '../types';

export type MockAdapterOptions = {
  storeId: StoreId;
  accountLabel?: string;
  inventory?: RemoteInventory | null;
  apps?: RemoteAppSummary[];
  listings?: RemoteListingSummary[];
  /** Fail when loading one of these export paths (partial-failure tests). */
  failPaths?: string[];
  /** Return a rate-limit result after this many non-unchanged operations. */
  rateLimitAfter?: number;
  retryAfterSeconds?: number;
};

function clone<T>(value: T): T {
  return structuredClone(value);
}

function emptyInventory(storeId: StoreId, listing: RemoteListingRef): RemoteInventory {
  return {
    storeId,
    remoteAppId: listing.remoteAppId,
    remoteAppName: listing.remoteAppName,
    listingId: listing.listingId,
    listingName: listing.listingName,
    fetchedAt: new Date().toISOString(),
    groups: [],
  };
}

/**
 * Deterministic in-memory adapter. It exercises the same plan/runner code path
 * as live adapters and makes mocked integration tests possible without Apple or
 * Google credentials. Mock state is persisted by the caller after each run.
 */
export class MockStoreAdapter implements StorePublishAdapter {
  readonly storeId: StoreId;
  readonly mode = 'mock' as const;
  private readonly options: MockAdapterOptions;
  private inventory: RemoteInventory | null;

  constructor(options: MockAdapterOptions) {
    this.storeId = options.storeId;
    this.options = options;
    this.inventory = options.inventory ? clone(options.inventory) : null;
  }

  async verify(): Promise<AdapterVerifyResult> {
    return {
      accountLabel: this.options.accountLabel ?? 'Appora mock store account',
      scopes: ['screenshots:write'],
    };
  }

  async listApps(): Promise<RemoteAppSummary[]> {
    return (
      this.options.apps ?? [
        {
          id: `mock-${this.storeId}-app`,
          name: 'Appora Mock App',
          bundleId: 'com.example.appora',
          platform: this.storeId === 'apple-app-store' ? 'ios' : 'android',
          primaryLocale: 'en-US',
        },
      ]
    );
  }

  async listListings(remoteAppId: string): Promise<RemoteListingSummary[]> {
    return (
      this.options.listings ?? [
        {
          id: `mock-${this.storeId}-listing`,
          remoteAppId,
          name: 'Production listing',
          locale: 'en-US',
          state: 'PREPARE_FOR_SUBMISSION',
        },
      ]
    );
  }

  async readInventory(listing: RemoteListingRef): Promise<RemoteInventory> {
    if (!this.inventory) return emptyInventory(this.storeId, listing);
    return clone({
      ...this.inventory,
      remoteAppId: listing.remoteAppId,
      remoteAppName: listing.remoteAppName,
      listingId: listing.listingId,
      listingName: listing.listingName,
      fetchedAt: new Date().toISOString(),
    });
  }

  async publish(
    plan: PublishPlan,
    loadFile: PublishFileLoader,
    options: { onProgress?: (progress: PublishProgress) => void } = {},
  ): Promise<AdapterPublishResult> {
    const groups = new Map<string, RemoteGroup>();
    for (const group of this.inventory?.groups ?? []) groups.set(group.key, clone(group));
    for (const definition of plan.groups) {
      if (!groups.has(definition.key)) {
        groups.set(definition.key, {
          key: definition.key,
          targetId: definition.targetId,
          deviceClass: definition.deviceClass,
          displayType: definition.displayType,
          storeLocale: definition.storeLocale,
          remoteGroupId: definition.remoteGroupId ?? `mock-group-${definition.key}`,
          screenshots: [],
        });
      }
    }

    const operations: AdapterPublishResult['operations'] = [];
    let processed = 0;
    let counter = 0;
    for (const operation of plan.operations) {
      if (operation.action === 'unchanged') {
        operations.push({ operationId: operation.id, status: 'skipped' });
        options.onProgress?.({
          groupKey: operation.groupKey,
          operationId: operation.id,
          status: 'skipped',
          completed: processed,
          total: plan.counts.total,
        });
        continue;
      }

      if (this.options.rateLimitAfter !== undefined && processed >= this.options.rateLimitAfter) {
        return {
          operations,
          groups: remoteGroupsFromPlan(plan, operations),
          error: 'Mock store API rate limit reached.',
          rateLimited: true,
          retryAfterSeconds: this.options.retryAfterSeconds ?? 5,
        };
      }

      const group = groups.get(operation.groupKey);
      if (!group) {
        const error = `Mock adapter has no group for ${operation.groupKey}.`;
        operations.push({ operationId: operation.id, status: 'failed', error });
        return { operations, groups: [...groups.values()], error };
      }

      if (operation.action === 'delete') {
        group.screenshots = group.screenshots.filter(
          (screenshot) => screenshot.id !== operation.remoteId,
        );
        processed += 1;
        operations.push({ operationId: operation.id, status: 'completed' });
        options.onProgress?.({
          groupKey: operation.groupKey,
          operationId: operation.id,
          status: 'completed',
          completed: processed,
          total: plan.counts.total,
        });
        continue;
      }

      if (!operation.file) {
        const error = `Operation ${operation.id} has no local file.`;
        operations.push({ operationId: operation.id, status: 'failed', error });
        return { operations, groups: [...groups.values()], error };
      }

      if (this.options.failPaths?.includes(operation.file.path)) {
        const error = `Mock upload failed for ${operation.file.path}.`;
        operations.push({ operationId: operation.id, status: 'failed', error });
        return {
          operations,
          groups: remoteGroupsFromPlan(plan, operations),
          error,
        };
      }

      try {
        const bytes = await loadFile(operation.file.path);
        if (bytes.byteLength === 0) throw new Error('The export file is empty.');
      } catch (error) {
        operations.push({
          operationId: operation.id,
          status: 'failed',
          error: error instanceof Error ? error.message : String(error),
        });
        return {
          operations,
          groups: remoteGroupsFromPlan(plan, operations),
          error: error instanceof Error ? error.message : String(error),
        };
      }

      if (operation.action === 'replace' && operation.remoteId) {
        group.screenshots = group.screenshots.filter(
          (screenshot) => screenshot.id !== operation.remoteId,
        );
      }
      counter += 1;
      const remoteId = `mock_${operation.file.sha256.slice(0, 12)}_${counter}`;
      group.screenshots = group.screenshots
        .filter((screenshot) => screenshot.order !== operation.order)
        .concat({
          id: remoteId,
          order: operation.order,
          checksum: operation.file.sha256,
          width: operation.file.width,
          height: operation.file.height,
          fileName: operation.file.path.split('/').pop() ?? operation.file.path,
          state: 'COMPLETE',
        })
        .sort((a, b) => a.order - b.order);
      processed += 1;
      operations.push({ operationId: operation.id, status: 'completed', remoteId });
      options.onProgress?.({
        groupKey: operation.groupKey,
        operationId: operation.id,
        status: 'completed',
        completed: processed,
        total: plan.counts.total,
      });
    }

    return { operations, groups: [...groups.values()] };
  }
}

export function createMockStoreAdapter(options: MockAdapterOptions): StorePublishAdapter {
  return new MockStoreAdapter(options);
}
