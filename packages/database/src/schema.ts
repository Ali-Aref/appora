import type { BrandTokens, DesignDocument } from '@appora/design-document';
import type {
  ExportJobStatus,
  ExportManifest,
  ExportRequest,
  ExportSnapshot,
  ExportValidationResult,
} from '@appora/export-core';
import type {
  PublishJobStatus,
  PublishPlan,
  PublishRequest,
  PublishTargetStatus,
  RemoteGroup,
  StoreConnectionAuthType,
  StoreConnectionStatus,
  StoreId,
} from '@appora/publish-core';
import type { AppPlatform, WorkspaceRole } from '@appora/contracts';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
};

export const users = pgTable(
  'users',
  {
    id: text('id').primaryKey(),
    email: text('email').notNull(),
    name: text('name').notNull(),
    passwordHash: text('password_hash').notNull(),
    platformRole: text('platform_role').$type<'member' | 'admin'>().notNull().default('member'),
    ...timestamps,
  },
  (table) => [uniqueIndex('users_email_unique').on(table.email)],
);

export const workspaces = pgTable(
  'workspaces',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    ...timestamps,
  },
  (table) => [index('workspaces_owner_idx').on(table.ownerId)],
);

export const workspaceMembers = pgTable(
  'workspace_members',
  {
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: text('role').$type<WorkspaceRole>().notNull().default('owner'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.workspaceId, table.userId] }),
    index('workspace_members_user_idx').on(table.userId),
  ],
);

export const apps = pgTable(
  'apps',
  {
    id: text('id').primaryKey(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    category: text('category'),
    platform: text('platform').$type<AppPlatform>().notNull().default('universal'),
    iconAssetId: text('icon_asset_id'),
    createdBy: text('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    ...timestamps,
  },
  (table) => [
    index('apps_workspace_idx').on(table.workspaceId),
    uniqueIndex('apps_workspace_name_unique').on(table.workspaceId, table.name),
  ],
);

export const projects = pgTable(
  'projects',
  {
    id: text('id').primaryKey(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    appId: text('app_id')
      .notNull()
      .references(() => apps.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    createdBy: text('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    archivedAt: timestamp('archived_at', { withTimezone: true, mode: 'date' }),
    ...timestamps,
  },
  (table) => [
    index('projects_workspace_idx').on(table.workspaceId),
    index('projects_app_idx').on(table.appId),
  ],
);

export const releases = pgTable(
  'releases',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    version: text('version').notNull(),
    isInitial: boolean('is_initial').notNull().default(false),
    notes: text('notes').notNull().default(''),
    status: text('status').$type<'active' | 'archived'>().notNull().default('active'),
    archivedAt: timestamp('archived_at', { withTimezone: true, mode: 'date' }),
    duplicatedFromId: text('duplicated_from_id'),
    createdBy: text('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    ...timestamps,
  },
  (table) => [
    index('releases_project_idx').on(table.projectId),
    index('releases_status_idx').on(table.status),
    uniqueIndex('releases_project_version_unique').on(table.projectId, table.version),
  ],
);

export const designRevisions = pgTable(
  'design_revisions',
  {
    id: text('id').primaryKey(),
    releaseId: text('release_id')
      .notNull()
      .references(() => releases.id, { onDelete: 'cascade' }),
    revision: integer('revision').notNull(),
    document: jsonb('document').$type<DesignDocument>().notNull(),
    createdBy: text('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    note: text('note'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('design_revisions_release_revision_unique').on(table.releaseId, table.revision),
    index('design_revisions_release_idx').on(table.releaseId),
  ],
);

export const releaseCheckpoints = pgTable(
  'release_checkpoints',
  {
    id: text('id').primaryKey(),
    releaseId: text('release_id')
      .notNull()
      .references(() => releases.id, { onDelete: 'cascade' }),
    revisionId: text('revision_id')
      .notNull()
      .references(() => designRevisions.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    notes: text('notes'),
    createdBy: text('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
  },
  (table) => [
    index('release_checkpoints_release_idx').on(table.releaseId),
    uniqueIndex('release_checkpoints_release_name_unique').on(table.releaseId, table.name),
  ],
);

export const assetFolders = pgTable(
  'asset_folders',
  {
    id: text('id').primaryKey(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('asset_folders_workspace_name_unique').on(table.workspaceId, table.name)],
);

export const assets = pgTable(
  'assets',
  {
    id: text('id').primaryKey(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
    folderId: text('folder_id').references(() => assetFolders.id, { onDelete: 'set null' }),
    kind: text('kind').$type<'capture' | 'starter'>().notNull().default('capture'),
    originalName: text('original_name').notNull(),
    mimeType: text('mime_type').notNull(),
    byteSize: integer('byte_size').notNull(),
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    sha256: text('sha256').notNull(),
    tags: jsonb('tags').$type<string[]>().notNull().default([]),
    storageKey: text('storage_key').notNull(),
    thumbnailKey: text('thumbnail_key').notNull(),
    createdBy: text('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
    deletedAt: timestamp('deleted_at', { withTimezone: true, mode: 'date' }),
  },
  (table) => [
    index('assets_workspace_idx').on(table.workspaceId),
    index('assets_project_idx').on(table.projectId),
    index('assets_sha_idx').on(table.workspaceId, table.sha256),
    index('assets_folder_idx').on(table.folderId),
  ],
);

export const templates = pgTable(
  'templates',
  {
    id: text('id').primaryKey(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    category: text('category').notNull().default('productivity'),
    style: text('style').notNull().default('minimal'),
    tags: jsonb('tags').$type<string[]>().notNull().default([]),
    platforms: jsonb('platforms').$type<string[]>().notNull().default([]),
    deviceFamilies: jsonb('device_families').$type<string[]>().notNull().default([]),
    status: text('status').$type<'draft' | 'published'>().notNull().default('draft'),
    currentVersion: integer('current_version').notNull().default(1),
    createdBy: text('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    ...timestamps,
  },
  (table) => [
    index('templates_workspace_idx').on(table.workspaceId),
    index('templates_status_idx').on(table.status),
    uniqueIndex('templates_workspace_name_unique').on(table.workspaceId, table.name),
  ],
);

export const templateVersions = pgTable(
  'template_versions',
  {
    id: text('id').primaryKey(),
    templateId: text('template_id')
      .notNull()
      .references(() => templates.id, { onDelete: 'cascade' }),
    version: integer('version').notNull(),
    document: jsonb('document').$type<DesignDocument>().notNull(),
    changelog: text('changelog'),
    createdBy: text('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('template_versions_template_version_unique').on(table.templateId, table.version),
    index('template_versions_template_idx').on(table.templateId),
  ],
);

export const templateFavorites = pgTable(
  'template_favorites',
  {
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    templateId: text('template_id').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.templateId] })],
);

export const brandKits = pgTable(
  'brand_kits',
  {
    id: text('id').primaryKey(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    tokens: jsonb('tokens').$type<BrandTokens>().notNull(),
    logoAssetId: text('logo_asset_id').references(() => assets.id, { onDelete: 'set null' }),
    appIconAssetId: text('app_icon_asset_id').references(() => assets.id, { onDelete: 'set null' }),
    fontIds: jsonb('font_ids').$type<string[]>().notNull().default([]),
    createdBy: text('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    ...timestamps,
  },
  (table) => [
    index('brand_kits_workspace_idx').on(table.workspaceId),
    uniqueIndex('brand_kits_workspace_name_unique').on(table.workspaceId, table.name),
  ],
);

export const fontAssets = pgTable(
  'font_assets',
  {
    id: text('id').primaryKey(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    family: text('family').notNull(),
    weight: integer('weight').notNull().default(400),
    style: text('style').$type<'normal' | 'italic'>().notNull().default('normal'),
    license: text('license').notNull(),
    licenseAcknowledged: boolean('license_acknowledged').notNull().default(false),
    storageKey: text('storage_key').notNull(),
    mimeType: text('mime_type').notNull(),
    byteSize: integer('byte_size').notNull(),
    createdBy: text('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
  },
  (table) => [index('font_assets_workspace_idx').on(table.workspaceId)],
);

export const exportJobs = pgTable(
  'export_jobs',
  {
    id: text('id').primaryKey(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    releaseId: text('release_id')
      .notNull()
      .references(() => releases.id, { onDelete: 'cascade' }),
    revisionId: text('revision_id')
      .notNull()
      .references(() => designRevisions.id, { onDelete: 'cascade' }),
    createdBy: text('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    status: text('status').$type<ExportJobStatus>().notNull().default('queued'),
    progress: integer('progress').notNull().default(0),
    request: jsonb('request').$type<ExportRequest>().notNull(),
    snapshot: jsonb('snapshot').$type<ExportSnapshot>().notNull(),
    specificationVersions: jsonb('specification_versions').$type<string[]>().notNull().default([]),
    fileCount: integer('file_count').notNull().default(0),
    checks: jsonb('checks').$type<ExportValidationResult>(),
    manifest: jsonb('manifest').$type<ExportManifest>(),
    resultKey: text('result_key'),
    zipKey: text('zip_key'),
    zipBytes: integer('zip_bytes'),
    zipChecksum: text('zip_checksum'),
    error: text('error'),
    cancelRequested: boolean('cancel_requested').notNull().default(false),
    idempotencyKey: text('idempotency_key'),
    /** Previous job whose unchanged outputs were reused (Sprint 09). */
    baselineJobId: text('baseline_job_id'),
    reusedFileCount: integer('reused_file_count').notNull().default(0),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }),
    startedAt: timestamp('started_at', { withTimezone: true, mode: 'date' }),
    completedAt: timestamp('completed_at', { withTimezone: true, mode: 'date' }),
    ...timestamps,
  },
  (table) => [
    index('export_jobs_workspace_idx').on(table.workspaceId),
    index('export_jobs_project_idx').on(table.projectId),
    index('export_jobs_release_idx').on(table.releaseId),
    index('export_jobs_status_idx').on(table.status),
    uniqueIndex('export_jobs_idempotency_unique').on(table.workspaceId, table.idempotencyKey),
  ],
);

export const exportFiles = pgTable(
  'export_files',
  {
    id: text('id').primaryKey(),
    jobId: text('job_id')
      .notNull()
      .references(() => exportJobs.id, { onDelete: 'cascade' }),
    path: text('path').notNull(),
    order: integer('order').notNull(),
    storeId: text('store_id').notNull(),
    targetId: text('target_id').notNull(),
    locale: text('locale').notNull(),
    format: text('format').notNull(),
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    byteSize: integer('byte_size').notNull(),
    checksum: text('checksum').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('export_files_job_path_unique').on(table.jobId, table.path),
    index('export_files_job_idx').on(table.jobId),
  ],
);

export const schemaMigrations = pgTable('schema_migrations', {
  version: integer('version').primaryKey(),
  appliedAt: timestamp('applied_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
});

export type PlatformRole = 'member' | 'admin';

export type AuditMetadata = Record<string, unknown>;

export const auditEvents = pgTable(
  'audit_events',
  {
    id: text('id').primaryKey(),
    actorId: text('actor_id').references(() => users.id, { onDelete: 'set null' }),
    actorEmail: text('actor_email'),
    workspaceId: text('workspace_id').references(() => workspaces.id, { onDelete: 'set null' }),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id'),
    summary: text('summary').notNull().default(''),
    metadata: jsonb('metadata').$type<AuditMetadata>().notNull().default({}),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
  },
  (table) => [
    index('audit_events_actor_idx').on(table.actorId),
    index('audit_events_action_idx').on(table.action),
    index('audit_events_entity_idx').on(table.entityType, table.entityId),
    index('audit_events_created_idx').on(table.createdAt),
  ],
);

export type StoreSpecVersionStatus = 'draft' | 'published' | 'archived';

export const storeSpecVersions = pgTable(
  'store_spec_versions',
  {
    id: text('id').primaryKey(),
    storeId: text('store_id').notNull(),
    version: text('version').notNull(),
    status: text('status').$type<StoreSpecVersionStatus>().notNull().default('draft'),
    specification: jsonb('specification').$type<Record<string, unknown>>().notNull(),
    checksum: text('checksum').notNull(),
    changelog: text('changelog').notNull().default(''),
    basedOnVersion: text('based_on_version'),
    createdBy: text('created_by').references(() => users.id, { onDelete: 'set null' }),
    publishedBy: text('published_by').references(() => users.id, { onDelete: 'set null' }),
    publishedAt: timestamp('published_at', { withTimezone: true, mode: 'date' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('store_spec_versions_store_version_unique').on(table.storeId, table.version),
    index('store_spec_versions_status_idx').on(table.status),
  ],
);

export type DeviceAssetVersionStatus = 'draft' | 'published' | 'archived';

export type DeviceAssetMetadata = {
  name: string;
  platform: string;
  family: string;
  style: string;
  licensing: {
    kind: string;
    license: string;
    note: string;
    attributionRequired: boolean;
  };
  notes: string;
};

export const deviceAssetVersions = pgTable(
  'device_asset_versions',
  {
    id: text('id').primaryKey(),
    frameId: text('frame_id').notNull(),
    version: integer('version').notNull(),
    status: text('status').$type<DeviceAssetVersionStatus>().notNull().default('draft'),
    metadata: jsonb('metadata').$type<DeviceAssetMetadata>().notNull(),
    basedOnVersion: integer('based_on_version').notNull().default(1),
    changelog: text('changelog').notNull().default(''),
    createdBy: text('created_by').references(() => users.id, { onDelete: 'set null' }),
    publishedBy: text('published_by').references(() => users.id, { onDelete: 'set null' }),
    publishedAt: timestamp('published_at', { withTimezone: true, mode: 'date' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('device_asset_versions_frame_version_unique').on(table.frameId, table.version),
    index('device_asset_versions_status_idx').on(table.status),
  ],
);

export type PlatformTemplateStatus = 'draft' | 'review' | 'published' | 'archived';

export const platformTemplates = pgTable(
  'platform_templates',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    category: text('category').notNull().default('productivity'),
    style: text('style').notNull().default('minimal'),
    tags: jsonb('tags').$type<string[]>().notNull().default([]),
    platforms: jsonb('platforms').$type<string[]>().notNull().default([]),
    deviceFamilies: jsonb('device_families').$type<string[]>().notNull().default([]),
    status: text('status').$type<PlatformTemplateStatus>().notNull().default('draft'),
    currentVersion: integer('current_version').notNull().default(1),
    license: text('license').notNull().default('original'),
    sourceBuiltinId: text('source_builtin_id'),
    previewGeneratedAt: timestamp('preview_generated_at', { withTimezone: true, mode: 'date' }),
    createdBy: text('created_by').references(() => users.id, { onDelete: 'set null' }),
    updatedBy: text('updated_by').references(() => users.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('platform_templates_slug_unique').on(table.slug),
    index('platform_templates_status_idx').on(table.status),
  ],
);

export const platformTemplateVersions = pgTable(
  'platform_template_versions',
  {
    id: text('id').primaryKey(),
    templateId: text('template_id')
      .notNull()
      .references(() => platformTemplates.id, { onDelete: 'cascade' }),
    version: integer('version').notNull(),
    document: jsonb('document').$type<DesignDocument>().notNull(),
    preview: jsonb('preview').$type<Record<string, string>>().notNull().default({}),
    changelog: text('changelog').notNull().default(''),
    createdBy: text('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('platform_template_versions_template_version_unique').on(
      table.templateId,
      table.version,
    ),
  ],
);

export const contentBlocks = pgTable('content_blocks', {
  key: text('key').primaryKey(),
  title: text('title').notNull(),
  body: text('body').notNull().default(''),
  updatedBy: text('updated_by').references(() => users.id, { onDelete: 'set null' }),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
});

export type AiConsentScope =
  | 'headlines'
  | 'translation'
  | 'palette'
  | 'design-review'
  | 'sensitive-scan'
  | 'template'
  | 'background';

export const aiConsents = pgTable(
  'ai_consents',
  {
    id: text('id').primaryKey(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    policyVersion: text('policy_version').notNull(),
    scopes: jsonb('scopes').$type<AiConsentScope[]>().notNull().default([]),
    grantedAt: timestamp('granted_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true, mode: 'date' }),
  },
  (table) => [
    uniqueIndex('ai_consents_workspace_user_unique').on(table.workspaceId, table.userId),
    index('ai_consents_workspace_idx').on(table.workspaceId),
  ],
);

export type AiUsageStatus = 'success' | 'failed' | 'blocked';

export const aiUsageEvents = pgTable(
  'ai_usage_events',
  {
    id: text('id').primaryKey(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    feature: text('feature').notNull(),
    provider: text('provider').notNull(),
    model: text('model').notNull(),
    status: text('status').$type<AiUsageStatus>().notNull(),
    promptTokens: integer('prompt_tokens').notNull().default(0),
    completionTokens: integer('completion_tokens').notNull().default(0),
    latencyMs: integer('latency_ms').notNull().default(0),
    requestHash: text('request_hash').notNull().default(''),
    error: text('error'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
  },
  (table) => [
    index('ai_usage_workspace_idx').on(table.workspaceId),
    index('ai_usage_feature_idx').on(table.feature),
    index('ai_usage_created_idx').on(table.createdAt),
  ],
);

export const aiSuggestionDecisions = pgTable(
  'ai_suggestion_decisions',
  {
    id: text('id').primaryKey(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    feature: text('feature').notNull(),
    suggestionId: text('suggestion_id').notNull(),
    decision: text('decision').$type<'accepted' | 'rejected' | 'undone'>().notNull(),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
  },
  (table) => [index('ai_decisions_workspace_idx').on(table.workspaceId)],
);

/**
 * Sprint 13 — encrypted store connections, app mappings, cached listing
 * inventory and immutable publish jobs. Credential material is encrypted by
 * server-only code before it reaches these columns.
 */
export const storeConnections = pgTable(
  'store_connections',
  {
    id: text('id').primaryKey(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    storeId: text('store_id').$type<StoreId>().notNull(),
    name: text('name').notNull(),
    status: text('status').$type<StoreConnectionStatus>().notNull().default('connected'),
    authType: text('auth_type').$type<StoreConnectionAuthType>().notNull(),
    accountLabel: text('account_label').notNull().default(''),
    scopes: jsonb('scopes').$type<string[]>().notNull().default([]),
    credentialsCiphertext: text('credentials_ciphertext'),
    credentialsIv: text('credentials_iv'),
    credentialsTag: text('credentials_tag'),
    keyVersion: integer('key_version').notNull().default(1),
    verifiedAt: timestamp('verified_at', { withTimezone: true, mode: 'date' }),
    lastError: text('last_error'),
    revokedAt: timestamp('revoked_at', { withTimezone: true, mode: 'date' }),
    createdBy: text('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    ...timestamps,
  },
  (table) => [
    index('store_connections_workspace_idx').on(table.workspaceId),
    index('store_connections_store_idx').on(table.storeId),
    uniqueIndex('store_connections_workspace_store_name_unique').on(
      table.workspaceId,
      table.storeId,
      table.name,
    ),
  ],
);

export const storeConnectionApps = pgTable(
  'store_connection_apps',
  {
    id: text('id').primaryKey(),
    connectionId: text('connection_id')
      .notNull()
      .references(() => storeConnections.id, { onDelete: 'cascade' }),
    appId: text('app_id')
      .notNull()
      .references(() => apps.id, { onDelete: 'cascade' }),
    remoteAppId: text('remote_app_id').notNull(),
    remoteAppName: text('remote_app_name').notNull(),
    platform: text('platform').$type<AppPlatform>().notNull().default('universal'),
    createdBy: text('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('store_connection_apps_connection_app_unique').on(table.connectionId, table.appId),
    index('store_connection_apps_connection_idx').on(table.connectionId),
    index('store_connection_apps_app_idx').on(table.appId),
  ],
);

export const storeListingCache = pgTable(
  'store_listing_cache',
  {
    id: text('id').primaryKey(),
    connectionId: text('connection_id')
      .notNull()
      .references(() => storeConnections.id, { onDelete: 'cascade' }),
    remoteAppId: text('remote_app_id').notNull(),
    listingId: text('listing_id').notNull(),
    listingName: text('listing_name').notNull(),
    remoteAppName: text('remote_app_name').notNull(),
    /** Remote inventory JSON (RemoteInventory) kept opaque to the database package. */
    inventory: jsonb('inventory').$type<Record<string, unknown>>().notNull(),
    fetchedAt: timestamp('fetched_at', { withTimezone: true, mode: 'date' }).notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('store_listing_cache_connection_listing_unique').on(
      table.connectionId,
      table.remoteAppId,
      table.listingId,
    ),
    index('store_listing_cache_connection_idx').on(table.connectionId),
  ],
);

export const publishJobs = pgTable(
  'publish_jobs',
  {
    id: text('id').primaryKey(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    releaseId: text('release_id')
      .notNull()
      .references(() => releases.id, { onDelete: 'cascade' }),
    exportJobId: text('export_job_id')
      .notNull()
      .references(() => exportJobs.id, { onDelete: 'cascade' }),
    connectionId: text('connection_id')
      .notNull()
      .references(() => storeConnections.id, { onDelete: 'restrict' }),
    createdBy: text('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    status: text('status').$type<PublishJobStatus>().notNull().default('queued'),
    progress: integer('progress').notNull().default(0),
    request: jsonb('request').$type<PublishRequest>().notNull(),
    plan: jsonb('plan').$type<PublishPlan>().notNull(),
    planHash: text('plan_hash').notNull(),
    error: text('error'),
    cancelRequested: boolean('cancel_requested').notNull().default(false),
    retryCount: integer('retry_count').notNull().default(0),
    maxAttempts: integer('max_attempts').notNull().default(3),
    idempotencyKey: text('idempotency_key'),
    nextAttemptAt: timestamp('next_attempt_at', { withTimezone: true, mode: 'date' }),
    startedAt: timestamp('started_at', { withTimezone: true, mode: 'date' }),
    completedAt: timestamp('completed_at', { withTimezone: true, mode: 'date' }),
    ...timestamps,
  },
  (table) => [
    index('publish_jobs_workspace_idx').on(table.workspaceId),
    index('publish_jobs_project_idx').on(table.projectId),
    index('publish_jobs_release_idx').on(table.releaseId),
    index('publish_jobs_connection_idx').on(table.connectionId),
    index('publish_jobs_status_idx').on(table.status),
    uniqueIndex('publish_jobs_idempotency_unique').on(table.workspaceId, table.idempotencyKey),
  ],
);

export const publishTargets = pgTable(
  'publish_targets',
  {
    id: text('id').primaryKey(),
    jobId: text('job_id')
      .notNull()
      .references(() => publishJobs.id, { onDelete: 'cascade' }),
    groupKey: text('group_key').notNull(),
    targetId: text('target_id').notNull(),
    deviceClass: text('device_class').notNull(),
    displayType: text('display_type').notNull(),
    storeLocale: text('store_locale').notNull(),
    status: text('status').$type<PublishTargetStatus>().notNull().default('pending'),
    totalOperations: integer('total_operations').notNull().default(0),
    completedOperations: integer('completed_operations').notNull().default(0),
    failedOperations: integer('failed_operations').notNull().default(0),
    remoteGroupId: text('remote_group_id'),
    error: text('error'),
    startedAt: timestamp('started_at', { withTimezone: true, mode: 'date' }),
    completedAt: timestamp('completed_at', { withTimezone: true, mode: 'date' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('publish_targets_job_group_unique').on(table.jobId, table.groupKey),
    index('publish_targets_job_idx').on(table.jobId),
    index('publish_targets_status_idx').on(table.status),
  ],
);

export type StoreConnectionRow = typeof storeConnections.$inferSelect;
export type StoreConnectionAppRow = typeof storeConnectionApps.$inferSelect;
export type StoreListingCacheRow = typeof storeListingCache.$inferSelect;
export type PublishJobRow = typeof publishJobs.$inferSelect;
export type PublishTargetRow = typeof publishTargets.$inferSelect;
export type CachedRemoteGroup = RemoteGroup;

export type UserRow = typeof users.$inferSelect;
export type WorkspaceRow = typeof workspaces.$inferSelect;
export type WorkspaceMemberRow = typeof workspaceMembers.$inferSelect;
export type AppRow = typeof apps.$inferSelect;
export type ProjectRow = typeof projects.$inferSelect;
export type ReleaseRow = typeof releases.$inferSelect;
export type ReleaseCheckpointRow = typeof releaseCheckpoints.$inferSelect;
export type DesignRevisionRow = typeof designRevisions.$inferSelect;
export type AssetRow = typeof assets.$inferSelect;
export type AssetFolderRow = typeof assetFolders.$inferSelect;
export type TemplateRow = typeof templates.$inferSelect;
export type TemplateVersionRow = typeof templateVersions.$inferSelect;
export type TemplateFavoriteRow = typeof templateFavorites.$inferSelect;
export type BrandKitRow = typeof brandKits.$inferSelect;
export type FontAssetRow = typeof fontAssets.$inferSelect;
export type ExportJobRow = typeof exportJobs.$inferSelect;
export type ExportFileRow = typeof exportFiles.$inferSelect;
export type AuditEventRow = typeof auditEvents.$inferSelect;
export type StoreSpecVersionRow = typeof storeSpecVersions.$inferSelect;
export type DeviceAssetVersionRow = typeof deviceAssetVersions.$inferSelect;
export type PlatformTemplateRow = typeof platformTemplates.$inferSelect;
export type PlatformTemplateVersionRow = typeof platformTemplateVersions.$inferSelect;
export type ContentBlockRow = typeof contentBlocks.$inferSelect;
export type AiConsentRow = typeof aiConsents.$inferSelect;
export type AiUsageEventRow = typeof aiUsageEvents.$inferSelect;
export type AiSuggestionDecisionRow = typeof aiSuggestionDecisions.$inferSelect;
