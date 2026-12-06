import { z } from 'zod';

/**
 * Shared, framework-independent types for store publishing (Sprint 13).
 *
 * Nothing in this package may be imported by client components: credentials and
 * platform request details stay inside server-only adapters. The schemas below
 * describe the public API and the immutable review/job snapshots.
 */

export const storeIdSchema = z.enum(['apple-app-store', 'google-play']);
export type StoreId = z.infer<typeof storeIdSchema>;

export const publishStrategySchema = z.enum(['merge', 'replace']);
export type PublishStrategy = z.infer<typeof publishStrategySchema>;

export const publishDeviceClassSchema = z.enum(['phone', 'tablet', 'feature-graphic']);
export type PublishDeviceClass = z.infer<typeof publishDeviceClassSchema>;

export const publishJobStatusSchema = z.enum([
  'queued',
  'processing',
  'completed',
  'partial',
  'failed',
  'cancelled',
]);
export type PublishJobStatus = z.infer<typeof publishJobStatusSchema>;

export const publishTargetStatusSchema = z.enum([
  'pending',
  'uploading',
  'verifying',
  'completed',
  'failed',
  'skipped',
]);
export type PublishTargetStatus = z.infer<typeof publishTargetStatusSchema>;

export const storeConnectionStatusSchema = z.enum([
  'connected',
  'error',
  'revoked',
  'disconnected',
]);
export type StoreConnectionStatus = z.infer<typeof storeConnectionStatusSchema>;

export const storeConnectionAuthTypeSchema = z.enum(['apple-api-key', 'google-service-account']);
export type StoreConnectionAuthType = z.infer<typeof storeConnectionAuthTypeSchema>;

const privateKeySchema = z
  .string()
  .trim()
  .min(64, 'Paste the full private key.')
  .max(20_000)
  .refine((value) => /BEGIN [A-Z ]*PRIVATE KEY/.test(value), {
    message: 'Paste a PEM private key including the BEGIN/END markers.',
  });

export const appleCredentialsSchema = z.object({
  issuerId: z.string().trim().min(1, 'Enter the App Store Connect issuer ID.').max(120),
  keyId: z.string().trim().min(1, 'Enter the API key ID.').max(120),
  privateKey: privateKeySchema,
});
export type AppleCredentials = z.infer<typeof appleCredentialsSchema>;

export const googleCredentialsSchema = z.object({
  serviceAccountEmail: z.string().trim().email('Enter the service-account email address.').max(254),
  privateKey: privateKeySchema,
  projectId: z.string().trim().max(120).optional(),
});
export type GoogleCredentials = z.infer<typeof googleCredentialsSchema>;

export const createStoreConnectionSchema = z.object({
  name: z.string().trim().min(1, 'Name the connection.').max(80),
  storeId: storeIdSchema,
  credentials: z.union([appleCredentialsSchema, googleCredentialsSchema]),
});
export type CreateStoreConnectionInput = z.infer<typeof createStoreConnectionSchema>;

export const updateStoreConnectionSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    credentials: z.union([appleCredentialsSchema, googleCredentialsSchema]).optional(),
  })
  .refine((value) => value.name !== undefined || value.credentials !== undefined, {
    message: 'Provide a name or rotated credentials.',
  });
export type UpdateStoreConnectionInput = z.infer<typeof updateStoreConnectionSchema>;

export const mapStoreAppSchema = z.object({
  appId: z.string().min(1, 'Choose a local app.'),
  remoteAppId: z.string().trim().min(1, 'Choose or enter the remote app identifier.').max(200),
  remoteAppName: z.string().trim().min(1).max(200),
});
export type MapStoreAppInput = z.infer<typeof mapStoreAppSchema>;

export type RemoteAppSummary = {
  id: string;
  name: string;
  bundleId?: string | null;
  platform?: 'ios' | 'android';
  primaryLocale?: string | null;
};

export type RemoteListingSummary = {
  id: string;
  remoteAppId: string;
  name: string;
  locale?: string | null;
  state?: string | null;
};

export const remoteScreenshotSchema = z.object({
  id: z.string().min(1),
  order: z.number().int().nonnegative(),
  checksum: z.string().nullable().optional(),
  width: z.number().int().nonnegative().nullable().optional(),
  height: z.number().int().nonnegative().nullable().optional(),
  fileName: z.string().nullable().optional(),
  state: z.string().nullable().optional(),
});
export type RemoteScreenshot = z.infer<typeof remoteScreenshotSchema>;

export const remoteGroupSchema = z.object({
  key: z.string().min(1),
  targetId: z.string().min(1),
  deviceClass: publishDeviceClassSchema,
  displayType: z.string().min(1),
  storeLocale: z.string().min(1),
  /** Opaque remote collection id (Apple screenshot set, Google package + type). */
  remoteGroupId: z.string().nullable().optional(),
  screenshots: z.array(remoteScreenshotSchema).default([]),
});
export type RemoteGroup = z.infer<typeof remoteGroupSchema>;

export const remoteInventorySchema = z.object({
  storeId: storeIdSchema,
  remoteAppId: z.string().min(1),
  remoteAppName: z.string().min(1),
  listingId: z.string().min(1),
  listingName: z.string().min(1),
  fetchedAt: z.string().datetime(),
  groups: z.array(remoteGroupSchema).default([]),
});
export type RemoteInventory = z.infer<typeof remoteInventorySchema>;

export type RemoteListingRef = {
  remoteAppId: string;
  remoteAppName: string;
  listingId: string;
  listingName: string;
};

export const publishLocaleSchema = z
  .string()
  .trim()
  .regex(/^[a-z]{2,3}(?:-[A-Z][a-z]{3})?(?:-[A-Z]{2})?$/, 'Use a locale such as en-US.');

export const publishPreviewRequestSchema = z.object({
  exportJobId: z.string().min(1, 'Choose a completed export.'),
  connectionId: z.string().min(1, 'Choose a store connection.'),
  appId: z.string().min(1, 'Choose the local app.'),
  listingId: z.string().min(1, 'Choose a store listing.'),
  listingName: z.string().trim().min(1, 'Choose a store listing.').max(300),
  targetIds: z.array(z.string().min(1)).min(1, 'Select at least one device target.').max(12),
  locales: z.array(publishLocaleSchema).min(1, 'Select at least one locale.').max(32),
  strategy: publishStrategySchema.default('merge'),
});
export type PublishPreviewRequest = z.infer<typeof publishPreviewRequestSchema>;

export const publishRequestSchema = z.object({
  exportJobId: z.string().min(1, 'Choose a completed export.'),
  connectionId: z.string().min(1, 'Choose a store connection.'),
  appId: z.string().min(1, 'Choose the local app.'),
  listingId: z.string().min(1, 'Choose a store listing.'),
  listingName: z.string().trim().min(1, 'Choose a store listing.').max(300),
  targetIds: z.array(z.string().min(1)).min(1, 'Select at least one device target.').max(12),
  locales: z.array(publishLocaleSchema).min(1, 'Select at least one locale.').max(32),
  strategy: publishStrategySchema.default('merge'),
  /** Hash returned by the publish review endpoint. */
  planHash: z.string().min(16, 'Review the publish plan again.'),
  idempotencyKey: z.string().min(1).max(200).optional(),
});
export type PublishRequest = z.infer<typeof publishRequestSchema>;

export const publishFileSnapshotSchema = z.object({
  path: z.string().min(1),
  order: z.number().int().positive(),
  targetId: z.string().min(1),
  deviceClass: publishDeviceClassSchema,
  storeId: storeIdSchema,
  locale: z.string().min(1),
  storeLocale: z.string().min(1),
  artboardId: z.string().min(1),
  artboardName: z.string().min(1),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  format: z.string().min(1),
  bytes: z.number().int().nonnegative(),
  sha256: z.string().min(1),
  /** Optional store-specific digests used to detect unchanged remote files. */
  md5: z.string().min(1).optional(),
  sha1: z.string().min(1).optional(),
});
export type PublishFileSnapshot = z.infer<typeof publishFileSnapshotSchema>;

export const publishOperationActionSchema = z.enum(['add', 'replace', 'delete', 'unchanged']);
export type PublishOperationAction = z.infer<typeof publishOperationActionSchema>;

export const publishPlanOperationSchema = z.object({
  id: z.string().min(1),
  groupKey: z.string().min(1),
  action: publishOperationActionSchema,
  targetId: z.string().min(1),
  deviceClass: publishDeviceClassSchema,
  displayType: z.string().min(1),
  storeLocale: z.string().min(1),
  order: z.number().int().nonnegative(),
  file: publishFileSnapshotSchema.optional(),
  remoteId: z.string().optional(),
  remoteChecksum: z.string().nullable().optional(),
  reason: z.string().min(1),
});
export type PublishPlanOperation = z.infer<typeof publishPlanOperationSchema>;

export const publishPlanGroupSchema = z.object({
  key: z.string().min(1),
  targetId: z.string().min(1),
  deviceClass: publishDeviceClassSchema,
  displayType: z.string().min(1),
  storeLocale: z.string().min(1),
  remoteGroupId: z.string().nullable().optional(),
  remoteCount: z.number().int().nonnegative(),
  localCount: z.number().int().nonnegative(),
  counts: z.object({
    add: z.number().int().nonnegative(),
    replace: z.number().int().nonnegative(),
    delete: z.number().int().nonnegative(),
    unchanged: z.number().int().nonnegative(),
  }),
});
export type PublishPlanGroup = z.infer<typeof publishPlanGroupSchema>;

export const publishPlanSchema = z.object({
  version: z.literal(1),
  createdAt: z.string().datetime(),
  exportJobId: z.string().min(1),
  exportRevisionId: z.string().min(1),
  exportRevision: z.number().int().nonnegative(),
  exportReleaseId: z.string().min(1),
  exportReleaseVersion: z.string().min(1),
  exportZipChecksum: z.string().nullable().optional(),
  projectName: z.string().min(1),
  connectionId: z.string().min(1),
  storeId: storeIdSchema,
  localAppId: z.string().min(1),
  localAppName: z.string().min(1),
  remoteAppId: z.string().min(1),
  remoteAppName: z.string().min(1),
  listingId: z.string().min(1),
  listingName: z.string().min(1),
  strategy: publishStrategySchema,
  targetIds: z.array(z.string().min(1)).min(1),
  locales: z.array(z.string().min(1)).min(1),
  groups: z.array(publishPlanGroupSchema),
  operations: z.array(publishPlanOperationSchema),
  counts: z.object({
    add: z.number().int().nonnegative(),
    replace: z.number().int().nonnegative(),
    delete: z.number().int().nonnegative(),
    unchanged: z.number().int().nonnegative(),
    total: z.number().int().nonnegative(),
  }),
  warnings: z.array(z.string()),
  blockers: z.array(z.string()),
  /** Replacing/deleting remote screenshots cannot be undone automatically. */
  reversible: z.boolean(),
  planHash: z.string().min(16),
});
export type PublishPlan = z.infer<typeof publishPlanSchema>;

export type PublishPlanInput = {
  createdAt?: string;
  exportJobId: string;
  exportSnapshot: {
    revisionId: string;
    revision: number;
    releaseId: string;
    releaseVersion: string;
    zipChecksum?: string | null;
    projectName: string;
  };
  files: readonly PublishFileSnapshot[];
  connectionId: string;
  storeId: StoreId;
  localAppId: string;
  localAppName: string;
  listing: RemoteListingRef;
  targetIds: readonly string[];
  locales: readonly string[];
  strategy: PublishStrategy;
  inventory: RemoteInventory;
};

export type AdapterOperationStatus = 'completed' | 'skipped' | 'failed';
export type AdapterOperationResult = {
  operationId: string;
  status: AdapterOperationStatus;
  remoteId?: string;
  error?: string;
};

export type AdapterPublishResult = {
  operations: AdapterOperationResult[];
  groups: RemoteGroup[];
  error?: string;
  /** True when the caller should back off and retry the whole job. */
  rateLimited?: boolean;
  retryAfterSeconds?: number;
};

export type AdapterVerifyResult = {
  accountLabel: string;
  scopes: string[];
};

export type PublishFileLoader = (path: string) => Promise<Uint8Array>;

export type PublishProgress = {
  groupKey: string;
  operationId: string;
  status: AdapterOperationStatus;
  completed: number;
  total: number;
};

export interface StorePublishAdapter {
  readonly storeId: StoreId;
  readonly mode: 'mock' | 'live';
  verify(): Promise<AdapterVerifyResult>;
  listApps(): Promise<RemoteAppSummary[]>;
  listListings(remoteAppId: string): Promise<RemoteListingSummary[]>;
  readInventory(listing: RemoteListingRef): Promise<RemoteInventory>;
  publish(
    plan: PublishPlan,
    loadFile: PublishFileLoader,
    options?: { onProgress?: (progress: PublishProgress) => void },
  ): Promise<AdapterPublishResult>;
}
