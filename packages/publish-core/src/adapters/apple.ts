import { createHash, sign } from 'node:crypto';
import {
  PublishAuthenticationError,
  PublishRateLimitError,
  PublishRemoteError,
  bytesToBase64Url,
  retryAfterFromResponse,
  sleep,
} from '../errors';
import { publishGroupKey, remoteGroupsFromPlan, targetForDisplayType } from '../plan';
import type {
  AdapterPublishResult,
  AdapterVerifyResult,
  AppleCredentials,
  PublishFileLoader,
  PublishProgress,
  RemoteAppSummary,
  RemoteGroup,
  RemoteInventory,
  RemoteListingRef,
  RemoteListingSummary,
  RemoteScreenshot,
  StorePublishAdapter,
} from '../types';

type JsonApiResource = {
  id: string;
  type: string;
  attributes?: Record<string, unknown>;
  relationships?: Record<string, unknown>;
};

type JsonApiList = { data?: JsonApiResource[]; errors?: JsonApiError[] };
type JsonApiError = { status?: string; code?: string; title?: string; detail?: string };
type JsonApiSingle = { data?: JsonApiResource; errors?: JsonApiError[] };

type UploadOperation = {
  method: string;
  url: string;
  length: number;
  offset: number;
  requestHeaders?: { name: string; value: string }[];
};

export type ApplePublisherOptions = {
  credentials: AppleCredentials;
  fetchImpl?: typeof fetch;
  baseUrl?: string;
  timeoutMs?: number;
  /** Upload/processing poll budget. */
  processingTimeoutMs?: number;
  pollIntervalMs?: number;
};

const DEFAULT_BASE = 'https://api.appstoreconnect.apple.com';
const DEFAULT_TIMEOUT = 30_000;
const DEFAULT_PROCESSING_TIMEOUT = 180_000;

function stringAttribute(resource: JsonApiResource, key: string): string | null {
  const value = resource.attributes?.[key];
  return typeof value === 'string' ? value : null;
}

/**
 * App Store Connect API adapter. Authentication is a short-lived ES256 JWT
 * (issuer id + key id + private key). Only screenshot resources are touched;
 * this adapter never submits an app for review or changes a release.
 */
export class ApplePublisherAdapter implements StorePublishAdapter {
  readonly storeId = 'apple-app-store' as const;
  readonly mode = 'live' as const;
  private readonly credentials: AppleCredentials;
  private readonly fetchImpl: typeof fetch;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly processingTimeoutMs: number;
  private readonly pollIntervalMs: number;
  private token?: { value: string; expiresAt: number };

  constructor(options: ApplePublisherOptions) {
    this.credentials = options.credentials;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE).replace(/\/$/, '');
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT;
    this.processingTimeoutMs = options.processingTimeoutMs ?? DEFAULT_PROCESSING_TIMEOUT;
    this.pollIntervalMs = options.pollIntervalMs ?? 2_000;
  }

  private authorization(): string {
    const now = Math.floor(Date.now() / 1000);
    if (this.token && this.token.expiresAt > now + 60) return this.token.value;
    const header = bytesToBase64Url(
      JSON.stringify({ alg: 'ES256', kid: this.credentials.keyId, typ: 'JWT' }),
    );
    const payload = bytesToBase64Url(
      JSON.stringify({
        iss: this.credentials.issuerId,
        iat: now,
        exp: now + 900,
        aud: 'appstoreconnect-v1',
      }),
    );
    const input = `${header}.${payload}`;
    const signature = sign('sha256', Buffer.from(input), {
      key: this.credentials.privateKey,
      dsaEncoding: 'ieee-p1363',
    });
    const value = `Bearer ${input}.${bytesToBase64Url(signature)}`;
    this.token = { value, expiresAt: now + 900 };
    return value;
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
        ...init,
        headers: {
          Authorization: this.authorization(),
          Accept: 'application/json',
          ...(init.body ? { 'Content-Type': 'application/json' } : {}),
          ...(init.headers ?? {}),
        },
        signal: controller.signal,
      });
      const text = await response.text();
      let body: unknown = null;
      try {
        body = text ? JSON.parse(text) : null;
      } catch {
        body = null;
      }
      if (!response.ok) {
        const errors = (body as { errors?: JsonApiError[] } | null)?.errors ?? [];
        const message =
          errors
            .map((error) => error.detail ?? error.title ?? error.code)
            .filter(Boolean)
            .join(' ') || `App Store Connect returned HTTP ${response.status}.`;
        if (response.status === 429) {
          throw new PublishRateLimitError(message, retryAfterFromResponse(response));
        }
        if (response.status === 401 || response.status === 403) {
          throw new PublishAuthenticationError(message);
        }
        throw new PublishRemoteError(message, {
          status: response.status,
          code: errors[0]?.code ?? 'APPLE_API_ERROR',
        });
      }
      return body as T;
    } catch (error) {
      if (error instanceof PublishRemoteError) throw error;
      if ((error as Error).name === 'AbortError') {
        throw new PublishRemoteError('App Store Connect did not answer in time.');
      }
      throw new PublishRemoteError(
        error instanceof Error ? error.message : 'App Store Connect request failed.',
      );
    } finally {
      clearTimeout(timer);
    }
  }

  async verify(): Promise<AdapterVerifyResult> {
    await this.request<JsonApiList>('/v1/apps?limit=1&fields[apps]=name');
    return {
      accountLabel: `App Store Connect key ${this.credentials.keyId}`,
      scopes: ['App Store Connect API key'],
    };
  }

  async listApps(): Promise<RemoteAppSummary[]> {
    const response = await this.request<JsonApiList>(
      '/v1/apps?limit=200&fields[apps]=name,bundleId,sku,primaryLocale',
    );
    return (response.data ?? []).map((resource) => ({
      id: resource.id,
      name: stringAttribute(resource, 'name') ?? resource.id,
      bundleId: stringAttribute(resource, 'bundleId'),
      platform: 'ios',
      primaryLocale: stringAttribute(resource, 'primaryLocale'),
    }));
  }

  async listListings(remoteAppId: string): Promise<RemoteListingSummary[]> {
    const response = await this.request<JsonApiList>(
      `/v1/apps/${encodeURIComponent(
        remoteAppId,
      )}/appStoreVersions?limit=50&filter[platform]=IOS&fields[appStoreVersions]=versionString,state,platform`,
    );
    return (response.data ?? []).map((resource) => {
      const version = stringAttribute(resource, 'versionString') ?? resource.id;
      const state = stringAttribute(resource, 'state');
      return {
        id: resource.id,
        remoteAppId,
        name: state ? `${version} · ${state}` : version,
        state,
      };
    });
  }

  private async localizationIds(versionId: string): Promise<{ id: string; locale: string }[]> {
    const response = await this.request<JsonApiList>(
      `/v1/appStoreVersions/${encodeURIComponent(
        versionId,
      )}/appStoreVersionLocalizations?limit=50&fields[appStoreVersionLocalizations]=locale`,
    );
    return (response.data ?? []).map((resource) => ({
      id: resource.id,
      locale: stringAttribute(resource, 'locale') ?? 'en-US',
    }));
  }

  private async screenshotSets(localizationId: string): Promise<JsonApiResource[]> {
    const response = await this.request<JsonApiList>(
      `/v1/appStoreVersionLocalizations/${encodeURIComponent(
        localizationId,
      )}/appScreenshotSets?limit=50&fields[appScreenshotSets]=screenshotDisplayType`,
    );
    return response.data ?? [];
  }

  private async screenshots(setId: string): Promise<JsonApiResource[]> {
    const response = await this.request<JsonApiList>(
      `/v1/appScreenshotSets/${encodeURIComponent(
        setId,
      )}/appScreenshots?limit=200&fields[appScreenshots]=fileName,fileSize,sourceFileChecksum,assetDeliveryState`,
    );
    return response.data ?? [];
  }

  async readInventory(listing: RemoteListingRef): Promise<RemoteInventory> {
    const groups: RemoteGroup[] = [];
    for (const localization of await this.localizationIds(listing.listingId)) {
      for (const set of await this.screenshotSets(localization.id)) {
        const displayType = stringAttribute(set, 'screenshotDisplayType') ?? '';
        const mapped = targetForDisplayType('apple-app-store', displayType);
        if (!mapped) continue;
        const resources = await this.screenshots(set.id);
        const screenshots: RemoteScreenshot[] = resources.map((resource, index) => {
          const state = resource.attributes?.assetDeliveryState as { state?: string } | undefined;
          return {
            id: resource.id,
            order: index,
            checksum: stringAttribute(resource, 'sourceFileChecksum'),
            width: null,
            height: null,
            fileName: stringAttribute(resource, 'fileName'),
            state: state?.state ?? null,
          };
        });
        groups.push({
          key: publishGroupKey(mapped.targetId, localization.locale),
          targetId: mapped.targetId,
          deviceClass: mapped.deviceClass,
          displayType,
          storeLocale: localization.locale,
          remoteGroupId: set.id,
          screenshots,
        });
      }
    }
    return {
      storeId: 'apple-app-store',
      remoteAppId: listing.remoteAppId,
      remoteAppName: listing.remoteAppName,
      listingId: listing.listingId,
      listingName: listing.listingName,
      fetchedAt: new Date().toISOString(),
      groups,
    };
  }

  private async deleteScreenshot(id: string): Promise<void> {
    try {
      await this.request(`/v1/appScreenshots/${encodeURIComponent(id)}`, { method: 'DELETE' });
    } catch (error) {
      if (error instanceof PublishRemoteError && error.status === 404) return;
      throw error;
    }
  }

  private async uploadScreenshot(
    setId: string,
    fileName: string,
    bytes: Uint8Array,
  ): Promise<string> {
    const created = await this.request<JsonApiSingle>('/v1/appScreenshots', {
      method: 'POST',
      body: JSON.stringify({
        data: {
          type: 'appScreenshots',
          attributes: { fileName, fileSize: bytes.byteLength },
          relationships: {
            appScreenshotSet: { data: { type: 'appScreenshotSets', id: setId } },
          },
        },
      }),
    });
    const resource = created.data;
    if (!resource) throw new PublishRemoteError('App Store Connect did not reserve a screenshot.');
    const uploadOperations = (resource.attributes?.uploadOperations ?? []) as UploadOperation[];
    for (const operation of uploadOperations) {
      const headers = Object.fromEntries(
        (operation.requestHeaders ?? []).map((header) => [header.name, header.value]),
      );
      const response = await this.fetchImpl(operation.url, {
        method: operation.method,
        headers,
        body: bytes.slice(operation.offset, operation.offset + operation.length),
      });
      if (!response.ok) {
        throw new PublishRemoteError(
          `Screenshot upload part failed with HTTP ${response.status}.`,
          { status: response.status },
        );
      }
    }
    const checksum = createHash('md5').update(bytes).digest('hex');
    await this.request(`/v1/appScreenshots/${encodeURIComponent(resource.id)}`, {
      method: 'PATCH',
      body: JSON.stringify({
        data: {
          type: 'appScreenshots',
          id: resource.id,
          attributes: { uploaded: true, sourceFileChecksum: checksum },
        },
      }),
    });
    await this.waitForProcessing(resource.id);
    return resource.id;
  }

  private async waitForProcessing(id: string): Promise<void> {
    const deadline = Date.now() + this.processingTimeoutMs;
    while (Date.now() < deadline) {
      const response = await this.request<JsonApiSingle>(
        `/v1/appScreenshots/${encodeURIComponent(id)}?fields[appScreenshots]=assetDeliveryState`,
      );
      const state = response.data?.attributes?.assetDeliveryState as
        { state?: string; errors?: { code?: string; description?: string }[] } | undefined;
      if (state?.state === 'COMPLETE') return;
      if (state?.state === 'FAILED') {
        throw new PublishRemoteError(
          state.errors
            ?.map((error) => error.description ?? error.code)
            .filter(Boolean)
            .join(' ') || 'App Store Connect could not process the screenshot.',
        );
      }
      await sleep(this.pollIntervalMs);
    }
    throw new PublishRemoteError('App Store Connect screenshot processing timed out.');
  }

  async publish(
    plan: Parameters<StorePublishAdapter['publish']>[0],
    loadFile: PublishFileLoader,
    options: { onProgress?: (progress: PublishProgress) => void } = {},
  ): Promise<AdapterPublishResult> {
    const operations: AdapterPublishResult['operations'] = [];
    const groupById = new Map(plan.groups.map((group) => [group.key, group]));
    let processed = 0;
    const total = plan.counts.total;

    try {
      for (const group of plan.groups) {
        const definition = groupById.get(group.key);
        if (!definition) continue;
        const groupOperations = plan.operations.filter(
          (operation) => operation.groupKey === group.key,
        );
        for (const operation of groupOperations.filter((entry) => entry.action === 'delete')) {
          if (!operation.remoteId) continue;
          await this.deleteScreenshot(operation.remoteId);
          processed += 1;
          operations.push({ operationId: operation.id, status: 'completed' });
          options.onProgress?.({
            groupKey: operation.groupKey,
            operationId: operation.id,
            status: 'completed',
            completed: processed,
            total,
          });
        }
        for (const operation of groupOperations.filter(
          (entry) => entry.action === 'add' || entry.action === 'replace',
        )) {
          if (!operation.file) continue;
          if (!definition.remoteGroupId) {
            throw new PublishRemoteError(
              `App Store Connect has no screenshot set for ${operation.storeLocale} / ${operation.displayType}. Create it in App Store Connect first.`,
            );
          }
          if (operation.action === 'replace' && operation.remoteId) {
            await this.deleteScreenshot(operation.remoteId);
          }
          const bytes = await loadFile(operation.file.path);
          const remoteId = await this.uploadScreenshot(
            definition.remoteGroupId,
            operation.file.path.split('/').pop() ?? 'screenshot.png',
            bytes,
          );
          processed += 1;
          operations.push({ operationId: operation.id, status: 'completed', remoteId });
          options.onProgress?.({
            groupKey: operation.groupKey,
            operationId: operation.id,
            status: 'completed',
            completed: processed,
            total,
          });
        }
      }
      return { operations, groups: remoteGroupsFromPlan(plan, operations) };
    } catch (error) {
      return {
        operations,
        groups: remoteGroupsFromPlan(plan, operations),
        error: error instanceof Error ? error.message : String(error),
        rateLimited: error instanceof PublishRateLimitError,
        retryAfterSeconds:
          error instanceof PublishRateLimitError ? error.retryAfterSeconds : undefined,
      };
    }
  }
}
