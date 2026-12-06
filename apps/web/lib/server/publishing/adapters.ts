import 'server-only';
import type { StoreConnectionRow } from '@appora/database';
import {
  ApplePublisherAdapter,
  GooglePublisherAdapter,
  PublishIntegrationDisabledError,
  createMockStoreAdapter,
  type AppleCredentials,
  type GoogleCredentials,
  type RemoteInventory,
  type StoreId,
  type StorePublishAdapter,
} from '@appora/publish-core';
import { env } from '@/lib/env';

export type PublishingAvailability = {
  storeId: StoreId;
  enabled: boolean;
  mode: 'mock' | 'live';
  reason: string | null;
};

export function publishingAvailability(storeId: StoreId): PublishingAvailability {
  if (!env.PUBLISHING_ENABLED) {
    return { storeId, enabled: false, mode: env.PUBLISH_MODE, reason: 'Publishing is disabled.' };
  }
  if (env.PUBLISH_MODE === 'mock') {
    return { storeId, enabled: true, mode: 'mock', reason: null };
  }
  const flag =
    storeId === 'apple-app-store' ? env.APPLE_PUBLISH_ENABLED : env.GOOGLE_PUBLISH_ENABLED;
  return {
    storeId,
    enabled: flag,
    mode: 'live',
    reason: flag
      ? null
      : `${storeId === 'apple-app-store' ? 'APPLE_PUBLISH_ENABLED' : 'GOOGLE_PUBLISH_ENABLED'} is not enabled. Live integrations stay disabled until an authorized test account and permission review are recorded.`,
  };
}

export type AdapterFactoryInput = {
  connection: StoreConnectionRow;
  credentials: AppleCredentials | GoogleCredentials | null;
  /** Cached remote inventory used by the mock adapter. */
  inventory?: RemoteInventory | null;
};

export function createStoreAdapter(input: AdapterFactoryInput): StorePublishAdapter {
  const availability = publishingAvailability(input.connection.storeId);
  if (!availability.enabled) {
    throw new PublishIntegrationDisabledError(
      availability.reason ?? 'This store integration is disabled.',
    );
  }

  if (env.PUBLISH_MODE === 'mock') {
    return createMockStoreAdapter({
      storeId: input.connection.storeId,
      accountLabel: input.connection.accountLabel || undefined,
      inventory: input.inventory ?? null,
    });
  }

  if (!input.credentials) {
    throw new PublishIntegrationDisabledError(
      'This connection has no credentials. Rotate or reconnect it before publishing.',
    );
  }

  if (input.connection.storeId === 'apple-app-store') {
    return new ApplePublisherAdapter({
      credentials: input.credentials as AppleCredentials,
      timeoutMs: env.APPORA_PUBLISH_TIMEOUT_MS,
      processingTimeoutMs: env.APPORA_PUBLISH_PROCESSING_TIMEOUT_MS,
    });
  }
  return new GooglePublisherAdapter({
    credentials: input.credentials as GoogleCredentials,
    timeoutMs: env.APPORA_PUBLISH_TIMEOUT_MS,
  });
}
