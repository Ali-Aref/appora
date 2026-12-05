import { designDocumentSchema, type DesignDocument } from '@appora/design-document';
import type {
  StoreDeviceClass,
  StoreId,
  StorePlatform,
  StoreTarget,
  TransparencyRule,
} from '@appora/store-specs';
import { z } from 'zod';

export const exportFormatSchema = z.enum(['png', 'jpeg']);
export type ExportFormat = z.infer<typeof exportFormatSchema>;

export const exportRequestSchema = z.object({
  releaseId: z.string().min(1, 'Choose a release.'),
  targetIds: z.array(z.string().min(1)).min(1, 'Select at least one store target.').max(16),
  artboardIds: z.array(z.string().min(1)).max(512).optional(),
  includeFeatureGraphic: z.boolean().default(false),
  format: z.union([exportFormatSchema, z.literal('auto')]).default('auto'),
  quality: z.number().int().min(40).max(100).default(90),
  locale: z
    .string()
    .regex(/^[a-z]{2,3}(?:-[A-Z]{2})?$/, 'Use a locale such as en-US.')
    .default('en-US'),
  /** Sprint 08: one job can render multiple locales in physical folder order. */
  locales: z.array(z.string().min(2).max(35)).min(1).max(32).optional(),
  idempotencyKey: z.string().min(1).max(200).optional(),
});

export type ExportRequest = z.infer<typeof exportRequestSchema>;

export type ExportSeverity = 'blocker' | 'warning' | 'note';

export type ExportIssueContext = {
  storeId?: StoreId;
  targetId?: string;
  artboardId?: string;
  layerId?: string;
  assetId?: string;
  locale?: string;
  storeLocale?: string;
  stringKey?: string;
  slotId?: string;
};

export type ExportIssue = {
  severity: ExportSeverity;
  code: string;
  message: string;
  context?: ExportIssueContext;
};

export type ExportValidationResult = {
  ok: boolean;
  issues: ExportIssue[];
  blockers: number;
  warnings: number;
  notes: number;
  fileCount: number;
};

export type ExportAssetSnapshot = {
  id: string;
  kind: 'capture' | 'starter';
  storageKey: string;
  mimeType: string;
  width: number;
  height: number;
  byteSize: number;
  sha256: string;
  originalName: string;
};

export type ExportFontSnapshot = {
  id: string;
  family: string;
  weight: number;
  style: 'normal' | 'italic';
  storageKey: string;
  mimeType: string;
  byteSize: number;
};

export type ExportSpecificationSnapshot = {
  id: string;
  storeId: StoreId;
  name: string;
  version: string;
  verifiedAt: string;
};

export type ExportTargetSnapshot = {
  target: StoreTarget;
  specificationId: string;
  specificationVersion: string;
  storeName: string;
};

export type ExportSnapshot = {
  version: 1;
  jobId: string;
  workspaceId: string;
  projectId: string;
  projectName: string;
  appId: string;
  appName: string;
  appPlatform: StorePlatform | 'universal';
  releaseId: string;
  releaseVersion: string;
  revisionId: string;
  revision: number;
  createdBy: string;
  createdAt: string;
  document: DesignDocument;
  assets: ExportAssetSnapshot[];
  fonts: ExportFontSnapshot[];
  request: ExportRequest;
  specifications: ExportSpecificationSnapshot[];
  targets: ExportTargetSnapshot[];
};

export const exportSnapshotSchema = z.object({
  version: z.literal(1),
  jobId: z.string().min(1),
  workspaceId: z.string().min(1),
  projectId: z.string().min(1),
  projectName: z.string().min(1),
  appId: z.string().min(1),
  appName: z.string().min(1),
  appPlatform: z.enum(['ios', 'android', 'universal']),
  releaseId: z.string().min(1),
  releaseVersion: z.string().min(1),
  revisionId: z.string().min(1),
  revision: z.number().int().min(0),
  createdBy: z.string().min(1),
  createdAt: z.string().datetime(),
  document: designDocumentSchema,
  assets: z.array(
    z.object({
      id: z.string().min(1),
      kind: z.enum(['capture', 'starter']),
      storageKey: z.string().min(1),
      mimeType: z.string().min(1),
      width: z.number().int().nonnegative(),
      height: z.number().int().nonnegative(),
      byteSize: z.number().int().nonnegative(),
      sha256: z.string().min(1),
      originalName: z.string().min(1),
    }),
  ),
  fonts: z.array(
    z.object({
      id: z.string().min(1),
      family: z.string().min(1),
      weight: z.number().int().min(100).max(900),
      style: z.enum(['normal', 'italic']),
      storageKey: z.string().min(1),
      mimeType: z.string().min(1),
      byteSize: z.number().int().nonnegative(),
    }),
  ),
  request: exportRequestSchema,
  specifications: z.array(
    z.object({
      id: z.string().min(1),
      storeId: z.enum(['apple-app-store', 'google-play']),
      name: z.string().min(1),
      version: z.string().min(1),
      verifiedAt: z.string().min(1),
    }),
  ),
  targets: z.array(
    z.object({
      target: z.custom<StoreTarget>(),
      specificationId: z.string().min(1),
      specificationVersion: z.string().min(1),
      storeName: z.string().min(1),
    }),
  ),
});

export type ExportArtboardKind = 'screenshot' | 'feature-graphic';

export type ExportPlanItem = {
  order: number;
  path: string;
  kind: ExportArtboardKind;
  storeId: StoreId;
  platform: StorePlatform;
  storeName: string;
  targetId: string;
  targetLabel: string;
  deviceClass: StoreDeviceClass | 'feature-graphic';
  specificationId: string;
  specificationVersion: string;
  locale: string;
  /** Store-specific folder identifier, e.g. de-DE for both stores. */
  storeLocale: string;
  artboardId: string;
  artboardIndex: number;
  artboardName: string;
  width: number;
  height: number;
  format: ExportFormat;
  quality: number;
  orientation: 'portrait' | 'landscape';
  transparency: TransparencyRule;
};

export type ExportFileResult = {
  path: string;
  order: number;
  bytes: number;
  checksum: string;
  width: number;
  height: number;
  format: ExportFormat;
};

export type ExportManifestFile = {
  order: number;
  path: string;
  kind: ExportArtboardKind;
  storeId: StoreId;
  platform: StorePlatform;
  targetId: string;
  targetLabel: string;
  deviceClass: StoreDeviceClass | 'feature-graphic';
  locale: string;
  storeLocale: string;
  artboardId: string;
  artboardName: string;
  width: number;
  height: number;
  format: ExportFormat;
  bytes: number;
  sha256: string;
};

export type ExportManifest = {
  formatVersion: 1;
  jobId: string;
  appName: string;
  projectName: string;
  releaseVersion: string;
  revision: number;
  createdAt: string;
  rendererVersion: string;
  locale: string;
  locales?: string[];
  specifications: ExportSpecificationSnapshot[];
  files: ExportManifestFile[];
  notes: string[];
};

export type ExportJobStatus = 'queued' | 'processing' | 'completed' | 'failed' | 'cancelled';

export type ExportResultFile = {
  version: 1;
  jobId: string;
  status: ExportJobStatus;
  progress: number;
  completedFiles: number;
  totalFiles: number;
  startedAt?: string;
  completedAt?: string;
  error?: string;
  attempts?: number;
  checks: ExportValidationResult;
  files: ExportFileResult[];
  manifest?: ExportManifest;
  zipKey?: string;
  zipBytes?: number;
  zipChecksum?: string;
};

export type ExportValidationInput = {
  document: DesignDocument;
  assets: readonly ExportAssetSnapshot[];
  fonts: readonly ExportFontSnapshot[];
  request: ExportRequest;
  targets: readonly ExportTargetSnapshot[];
  specifications: readonly ExportSpecificationSnapshot[];
  appPlatform: StorePlatform | 'universal';
  presetIdsByArtboard?: Record<string, string | undefined>;
};
