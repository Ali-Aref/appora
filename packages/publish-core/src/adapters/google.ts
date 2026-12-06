import { sign } from 'node:crypto';
import {
  PublishAuthenticationError,
  PublishRateLimitError,
  PublishRemoteError,
  bytesToBase64Url,
  retryAfterFromResponse,
} from '../errors';
import { publishGroupKey, remoteGroupsFromPlan, targetForDisplayType } from '../plan';
import type {
  AdapterPublishResult,
  AdapterVerifyResult,
  GoogleCredentials,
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

type GoogleImage = {
  id?: string;
  url?: string;
  sha1?: string;
  sha256?: string;
};

type GoogleListing = {
  language?: string;
  title?: string;
};

type GoogleEdit = { id?: string; expiryTime?: string };

export type GooglePublisherOptions = {
  credentials: GoogleCredentials;
  fetchImpl?: typeof fetch;
  baseUrl?: string;
  tokenUrl?: string;
  timeoutMs?: number;
};

const DEFAULT_BASE = 'https://androidpublisher.googleapis.com';
const DEFAULT_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const DEFAULT_TIMEOUT = 30_000;

const GOOGLE_IMAGE_TYPES = ['phoneScreenshots', 'tenInchScreenshots', 'featureGraphic'] as const;

/**
 * Google Play Android Publisher adapter. It creates an edit, uploads listing
 * images, and commits the edit with `changesNotSentForReview=true`; it never
 * submits an app for review or promotes a release.
 */
export class GooglePublisherAdapter implements StorePublishAdapter {
  readonly storeId = 'google-play' as const;
  readonly mode = 'live' as const;
  private readonly credentials: GoogleCredentials;
  private readonly fetchImpl: typeof fetch;
  private readonly baseUrl: string;
  private readonly tokenUrl: string;
  private readonly timeoutMs: number;
  private token?: { value: string; expiresAt: number };

  constructor(options: GooglePublisherOptions) {
    this.credentials = options.credentials;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE).replace(/\/$/, '');
    this.tokenUrl = options.tokenUrl ?? DEFAULT_TOKEN_URL;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT;
  }

  private async accessToken(): Promise<string> {
    const now = Math.floor(Date.now() / 1000);
    if (this.token && this.token.expiresAt > now + 60) return this.token.value;
    const header = bytesToBase64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const payload = bytesToBase64Url(
      JSON.stringify({
        iss: this.credentials.serviceAccountEmail,
        scope: 'https://www.googleapis.com/auth/androidpublisher',
        aud: this.tokenUrl,
        iat: now,
        exp: now + 3600,
      }),
    );
    const input = `${header}.${payload}`;
    const signature = sign('RSA-SHA256', Buffer.from(input), this.credentials.privateKey);
    const assertion = `${input}.${bytesToBase64Url(signature)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchImpl(this.tokenUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
          assertion,
        }),
        signal: controller.signal,
      });
      const body = (await response.json().catch(() => null)) as {
        access_token?: string;
        expires_in?: number;
        error_description?: string;
      } | null;
      if (!response.ok || !body?.access_token) {
        throw new PublishAuthenticationError(
          body?.error_description ?? 'Google service-account authentication failed.',
        );
      }
      this.token = {
        value: body.access_token,
        expiresAt: now + Math.max(60, body.expires_in ?? 3600),
      };
      return body.access_token;
    } catch (error) {
      if (error instanceof PublishRemoteError) throw error;
      throw new PublishAuthenticationError(
        error instanceof Error ? error.message : 'Google authentication failed.',
      );
    } finally {
      clearTimeout(timer);
    }
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const token = await this.accessToken();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
        ...init,
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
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
        const message =
          (body as { error?: { message?: string; status?: string } } | null)?.error?.message ??
          `Google Play returned HTTP ${response.status}.`;
        if (response.status === 429) {
          throw new PublishRateLimitError(message, retryAfterFromResponse(response));
        }
        if (response.status === 401 || response.status === 403) {
          throw new PublishAuthenticationError(message);
        }
        throw new PublishRemoteError(message, {
          status: response.status,
          code:
            (body as { error?: { status?: string } } | null)?.error?.status ?? 'GOOGLE_API_ERROR',
        });
      }
      return body as T;
    } catch (error) {
      if (error instanceof PublishRemoteError) throw error;
      if ((error as Error).name === 'AbortError') {
        throw new PublishRemoteError('Google Play did not answer in time.');
      }
      throw new PublishRemoteError(
        error instanceof Error ? error.message : 'Google Play request failed.',
      );
    } finally {
      clearTimeout(timer);
    }
  }

  private editPath(packageName: string, editId: string): string {
    return `/androidpublisher/v3/applications/${encodeURIComponent(
      packageName,
    )}/edits/${encodeURIComponent(editId)}`;
  }

  private async createEdit(packageName: string): Promise<string> {
    const response = await this.request<GoogleEdit>(
      `/androidpublisher/v3/applications/${encodeURIComponent(packageName)}/edits`,
      { method: 'POST', body: JSON.stringify({}) },
    );
    if (!response.id) throw new PublishRemoteError('Google Play did not create an edit.');
    return response.id;
  }

  private async deleteEdit(packageName: string, editId: string): Promise<void> {
    try {
      await this.request(this.editPath(packageName, editId), { method: 'DELETE' });
    } catch {
      // Edits expire automatically; a failed cleanup must not hide the real error.
    }
  }

  async verify(): Promise<AdapterVerifyResult> {
    await this.accessToken();
    return {
      accountLabel: this.credentials.projectId
        ? `${this.credentials.serviceAccountEmail} · ${this.credentials.projectId}`
        : this.credentials.serviceAccountEmail,
      scopes: ['https://www.googleapis.com/auth/androidpublisher'],
    };
  }

  async listApps(): Promise<RemoteAppSummary[]> {
    // Android Publisher has no supported "list all apps" endpoint. The operator
    // maps a local app to an explicit package name instead.
    return [];
  }

  async listListings(remoteAppId: string): Promise<RemoteListingSummary[]> {
    const editId = await this.createEdit(remoteAppId);
    try {
      const response = await this.request<{ listings?: GoogleListing[] }>(
        `${this.editPath(remoteAppId, editId)}/listings`,
      );
      return (response.listings ?? []).flatMap((listing) => {
        const locale = listing.language;
        if (!locale) return [];
        return [
          {
            id: `${remoteAppId}:${locale}`,
            remoteAppId,
            name: listing.title ? `${listing.title} · ${locale}` : locale,
            locale,
            state: 'listing',
          },
        ];
      });
    } finally {
      await this.deleteEdit(remoteAppId, editId);
    }
  }

  private languageFromListing(listing: RemoteListingRef): string {
    const prefix = `${listing.remoteAppId}:`;
    if (listing.listingId.startsWith(prefix)) {
      return listing.listingId.slice(prefix.length);
    }
    return listing.listingId;
  }

  async readInventory(listing: RemoteListingRef): Promise<RemoteInventory> {
    const packageName = listing.remoteAppId;
    const language = this.languageFromListing(listing);
    const editId = await this.createEdit(packageName);
    try {
      const groups: RemoteGroup[] = [];
      for (const imageType of GOOGLE_IMAGE_TYPES) {
        const mapped = targetForDisplayType('google-play', imageType);
        if (!mapped) continue;
        const response = await this.request<{ images?: GoogleImage[] }>(
          `${this.editPath(packageName, editId)}/listings/${encodeURIComponent(
            language,
          )}/${imageType}`,
        );
        const screenshots: RemoteScreenshot[] = (response.images ?? []).map((image, index) => ({
          id: image.id ?? image.url ?? `${imageType}-${index}`,
          order: index,
          checksum: image.sha256 ?? image.sha1 ?? null,
          width: null,
          height: null,
          fileName: null,
          state: 'listed',
        }));
        groups.push({
          key: publishGroupKey(mapped.targetId, language),
          targetId: mapped.targetId,
          deviceClass: mapped.deviceClass,
          displayType: imageType,
          storeLocale: language,
          remoteGroupId: `${packageName}:${language}:${imageType}`,
          screenshots,
        });
      }
      return {
        storeId: 'google-play',
        remoteAppId: packageName,
        remoteAppName: listing.remoteAppName,
        listingId: listing.listingId,
        listingName: listing.listingName,
        fetchedAt: new Date().toISOString(),
        groups,
      };
    } finally {
      await this.deleteEdit(packageName, editId);
    }
  }

  private async uploadImage(
    packageName: string,
    editId: string,
    language: string,
    imageType: string,
    bytes: Uint8Array,
    contentType: string,
  ): Promise<string> {
    const token = await this.accessToken();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchImpl(
        `${this.baseUrl}/upload/androidpublisher/v3/applications/${encodeURIComponent(
          packageName,
        )}/edits/${encodeURIComponent(editId)}/listings/${encodeURIComponent(
          language,
        )}/${imageType}?uploadType=media`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': contentType,
          },
          body: bytes as unknown as BodyInit,
          signal: controller.signal,
        },
      );
      const text = await response.text();
      const body = text ? (JSON.parse(text) as { image?: GoogleImage }) : null;
      if (!response.ok) {
        const message =
          (body as { error?: { message?: string } } | null)?.error?.message ??
          `Google Play image upload failed with HTTP ${response.status}.`;
        if (response.status === 429) {
          throw new PublishRateLimitError(message, retryAfterFromResponse(response));
        }
        throw new PublishRemoteError(message, { status: response.status });
      }
      return body?.image?.id ?? body?.image?.url ?? 'uploaded';
    } finally {
      clearTimeout(timer);
    }
  }

  async publish(
    plan: Parameters<StorePublishAdapter['publish']>[0],
    loadFile: PublishFileLoader,
    options: { onProgress?: (progress: PublishProgress) => void } = {},
  ): Promise<AdapterPublishResult> {
    const packageName = plan.remoteAppId;
    let editId: string;
    try {
      editId = await this.createEdit(packageName);
    } catch (error) {
      return {
        operations: [],
        groups: [],
        error: error instanceof Error ? error.message : String(error),
        rateLimited: error instanceof PublishRateLimitError,
        retryAfterSeconds:
          error instanceof PublishRateLimitError ? error.retryAfterSeconds : undefined,
      };
    }

    const operations: AdapterPublishResult['operations'] = [];
    const total = plan.counts.total;
    let processed = 0;
    let committed = false;
    try {
      for (const group of plan.groups) {
        const groupOperations = plan.operations.filter(
          (operation) => operation.groupKey === group.key,
        );
        const language = group.storeLocale;
        const imageType = group.displayType;
        const deletes = groupOperations.filter((operation) => operation.action === 'delete');
        if (deletes.length > 0) {
          await this.request(
            `${this.editPath(packageName, editId)}/listings/${encodeURIComponent(
              language,
            )}/${imageType}`,
            { method: 'DELETE' },
          );
          for (const operation of deletes) {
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
        }
        for (const operation of groupOperations.filter(
          (entry) => entry.action === 'add' || entry.action === 'replace',
        )) {
          if (!operation.file) continue;
          const bytes = await loadFile(operation.file.path);
          const remoteId = await this.uploadImage(
            packageName,
            editId,
            language,
            imageType,
            bytes,
            operation.file.format === 'jpeg' ? 'image/jpeg' : 'image/png',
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
      // Explicitly commit listing images without sending anything for review.
      // ERROR_IF_IN_REVIEW prevents the default behaviour from cancelling an
      // existing Play review when this edit is committed.
      await this.request(
        `${this.editPath(
          packageName,
          editId,
        )}:commit?changesNotSentForReview=true&changesInReviewBehavior=ERROR_IF_IN_REVIEW`,
        { method: 'POST', body: JSON.stringify({}) },
      );
      committed = true;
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
    } finally {
      if (!committed) await this.deleteEdit(packageName, editId);
    }
  }
}
