import type { DesignDocument } from '@appora/design-document';
import { z } from 'zod';

export const RELEASE_STATUSES = ['active', 'archived'] as const;
export const releaseStatusSchema = z.enum(RELEASE_STATUSES);
export type ReleaseStatus = z.infer<typeof releaseStatusSchema>;

export const releaseNotesSchema = z.string().trim().max(4000).default('');
export const releaseVersionSchema = z
  .string()
  .trim()
  .min(1, 'A release version is required.')
  .max(32, 'Release versions are 32 characters or fewer.')
  .regex(/^[0-9A-Za-z][0-9A-Za-z._+-]*$/, 'Use letters, numbers, dot, dash, underscore or plus.');

export const createReleaseSchema = z.object({
  name: z.string().trim().min(1, 'Release name is required.').max(120),
  version: releaseVersionSchema,
  notes: releaseNotesSchema.optional(),
  /** Copy the current latest revision from this release when omitted. */
  sourceReleaseId: z.string().min(1).optional(),
  sourceRevision: z.number().int().min(0).optional(),
});
export type CreateReleaseInput = z.infer<typeof createReleaseSchema>;

export const duplicateReleaseSchema = z.object({
  version: releaseVersionSchema,
  name: z.string().trim().min(1).max(120).optional(),
  notes: releaseNotesSchema.optional(),
});
export type DuplicateReleaseInput = z.infer<typeof duplicateReleaseSchema>;

export const updateReleaseSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    notes: releaseNotesSchema.optional(),
    status: releaseStatusSchema.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, 'Provide at least one field to update.');
export type UpdateReleaseInput = z.infer<typeof updateReleaseSchema>;

export const createCheckpointSchema = z.object({
  name: z.string().trim().min(1, 'Checkpoint name is required.').max(120),
  notes: z.string().trim().max(2000).optional(),
  revision: z.number().int().min(0).optional(),
});
export type CreateCheckpointInput = z.infer<typeof createCheckpointSchema>;

export const restoreRevisionSchema = z.object({
  revision: z.number().int().min(0),
  note: z.string().trim().max(500).optional(),
});

export const CHANGE_KINDS = ['capture', 'style', 'translation', 'structure'] as const;
export const changeKindSchema = z.enum(CHANGE_KINDS);
export type ChangeKind = z.infer<typeof changeKindSchema>;

export type RevisionComparison = {
  changed: boolean;
  captures: string[];
  styles: string[];
  translations: string[];
  structure: string[];
  /** Artboards touched by at least one change. */
  affectedArtboards: { id: string; name: string; changes: ChangeKind[] }[];
  summary: {
    captures: number;
    styles: number;
    translations: number;
    structure: number;
    affectedArtboards: number;
  };
};

export type SemanticCaptureQuery = {
  semanticKey?: string;
  slotId?: string;
  platform?: 'ios' | 'android' | 'universal';
  family?: 'phone' | 'tablet' | 'any';
  locale?: string;
  artboardIds?: string[];
  /** Restrict replacement to one artboard or one slot. */
  scope?: 'all' | 'artboard' | 'slot';
};

export type CaptureBindingImpact = {
  slotId: string;
  slotName: string;
  artboardId: string;
  artboardName: string;
  semanticKey?: string;
  locale?: string;
  platform: 'ios' | 'android' | 'universal';
  family?: 'phone' | 'tablet' | 'any';
  layerIds: string[];
  currentAssetIds: string[];
};

export type SemanticCapturePreview = {
  query: Required<Pick<SemanticCaptureQuery, 'scope'>> & SemanticCaptureQuery;
  bindings: CaptureBindingImpact[];
  affectedArtboardIds: string[];
  affectedLayerIds: string[];
  affectedSlotIds: string[];
  availableSemanticKeys: { key: string; slots: number; artboards: number }[];
};

export type SemanticCaptureReplacement = {
  document: DesignDocument;
  impact: SemanticCapturePreview;
  replacedSlots: number;
  replacedLayers: number;
};

export const portableBundleAssetSchema = z.object({
  id: z.string().min(1).max(128),
  originalName: z.string().min(1).max(200),
  mimeType: z.enum(['image/png', 'image/jpeg']),
  width: z.number().int().nonnegative(),
  height: z.number().int().nonnegative(),
  byteSize: z.number().int().nonnegative(),
  crc32: z.string().regex(/^[0-9a-f]{8}$/),
  sha256: z
    .string()
    .regex(/^[0-9a-f]{64}$/)
    .optional(),
  path: z.string().min(1).max(240),
});

export type PortableBundleAsset = z.infer<typeof portableBundleAssetSchema>;

export const portableBundleManifestSchema = z.object({
  format: z.literal('appora-portable-bundle'),
  version: z.literal(1),
  exportedAt: z.string().datetime(),
  projectName: z.string().min(1).max(200),
  document: z.custom<DesignDocument>(),
  assets: z.array(portableBundleAssetSchema).max(500),
});
export type PortableBundleManifest = z.infer<typeof portableBundleManifestSchema>;

export type PortableBundleInputAsset = {
  id: string;
  originalName: string;
  mimeType: 'image/png' | 'image/jpeg';
  width: number;
  height: number;
  data: Uint8Array;
  sha256?: string;
};

export type ParsedPortableBundle = {
  manifest: PortableBundleManifest;
  assets: Map<string, Uint8Array>;
  warnings: string[];
};

export const PORTABLE_BUNDLE_MAX_BYTES = 100 * 1024 * 1024;
export const PORTABLE_BUNDLE_MAX_ASSETS = 500;
