import 'server-only';
import { collectAssetIds, createId } from '@appora/design-document';
import {
  buildExportPlan,
  exportRequestSchema,
  exportSnapshotSchema,
  validateExportInput,
  type ExportJobStatus,
  type ExportManifest,
  type ExportRequest,
  type ExportResultFile,
  type ExportSnapshot,
  type ExportTargetSnapshot,
  type ExportValidationResult,
} from '@appora/export-core';
import { computeOutputDependencyHash } from '@appora/release-core';
import { RENDERER_VERSION } from '@appora/renderer';
import { type StoreSpecification, type StoreTarget } from '@appora/store-specs';
import {
  apps,
  assets,
  designRevisions,
  exportFiles,
  exportJobs,
  fontAssets,
  projects,
  releases,
  users,
  workspaceMembers,
  workspaces,
} from '@appora/database';
import { and, desc, eq, inArray, isNull, lt } from 'drizzle-orm';
import { env } from '@/lib/env';
import { db } from '../db';
import { AuthorizationError, ConflictError, RateLimitError, ValidationError } from '../errors';
import { deleteObject, getObject, getObjectOrNull, putObject } from '../storage';
import { enqueueExport, removeQueuedExport } from '../export-queue';
import { enforceRateLimit } from '../rate-limit';
import { requireWorkspaceMembership } from './users';
import { listPublicStoreSpecifications } from './store-specs-admin';

const RETENTION_DAYS = 30;

export type ExportJobRow = typeof exportJobs.$inferSelect;

export type ExportJobSummary = {
  id: string;
  projectId: string;
  projectName: string;
  releaseId: string;
  releaseName: string;
  releaseVersion: string;
  revisionId: string;
  revision: number;
  status: ExportJobStatus;
  progress: number;
  fileCount: number;
  completedFiles: number;
  reusedFileCount: number;
  baselineJobId: string | null;
  error: string | null;
  cancelRequested: boolean;
  createdAt: Date;
  startedAt: Date | null;
  completedAt: Date | null;
  expiresAt: Date | null;
  specificationVersions: string[];
  request: ExportRequest;
  checks: ExportValidationResult | null;
  manifest: ExportManifest | null;
  files: {
    path: string;
    order: number;
    width: number;
    height: number;
    format: string;
    bytes: number;
    checksum: string;
    reused?: boolean;
  }[];
  zipBytes: number | null;
  downloadUrl: string | null;
};

export function exportJobPaths(jobId: string) {
  const prefix = `exports/${jobId}`;
  return {
    prefix,
    snapshot: `${prefix}/snapshot.json`,
    result: `${prefix}/result.json`,
    cancel: `${prefix}/cancel`,
    zip: `${prefix}/export.zip`,
  };
}

function toDate(value: string | undefined): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function summary(row: ExportJobRow, result?: ExportResultFile | null): ExportJobSummary {
  const files =
    result?.files?.map((file) => ({
      path: file.path,
      order: file.order,
      width: file.width,
      height: file.height,
      format: file.format,
      bytes: file.bytes,
      checksum: file.checksum,
      reused: file.reused,
    })) ??
    row.manifest?.files.map((file) => ({
      path: file.path,
      order: file.order,
      width: file.width,
      height: file.height,
      format: file.format,
      bytes: file.bytes,
      checksum: file.sha256,
      reused: file.reused,
    })) ??
    [];
  const reusedFileCount =
    result?.files?.filter((file) => file.reused).length ??
    row.reusedFileCount ??
    files.filter((file) => file.reused).length;
  return {
    id: row.id,
    projectId: row.projectId,
    projectName: row.snapshot.projectName,
    releaseId: row.releaseId,
    releaseName: row.snapshot.releaseName ?? row.snapshot.releaseVersion,
    releaseVersion: row.snapshot.releaseVersion,
    revisionId: row.revisionId,
    revision: row.snapshot.revision,
    status: row.status,
    progress: row.progress,
    fileCount: row.fileCount,
    completedFiles: result?.completedFiles ?? files.length,
    reusedFileCount,
    baselineJobId: row.baselineJobId ?? null,
    error: row.error,
    cancelRequested: row.cancelRequested,
    createdAt: row.createdAt,
    startedAt: row.startedAt,
    completedAt: row.completedAt,
    expiresAt: row.expiresAt,
    specificationVersions: row.specificationVersions,
    request: row.request,
    checks: row.checks ?? null,
    manifest: row.manifest ?? null,
    files,
    zipBytes: row.zipBytes,
    downloadUrl: row.status === 'completed' ? `/api/v1/exports/${row.id}/download` : null,
  };
}

export async function requireExportAccess(userId: string, jobId: string): Promise<ExportJobRow> {
  const database = await db();
  const rows = await database
    .select({ job: exportJobs })
    .from(exportJobs)
    .innerJoin(workspaceMembers, eq(workspaceMembers.workspaceId, exportJobs.workspaceId))
    .where(and(eq(exportJobs.id, jobId), eq(workspaceMembers.userId, userId)))
    .limit(1);
  const job = rows[0]?.job;
  if (!job) throw new AuthorizationError('Export not found.');
  return job;
}

function resolveTargets(
  targetIds: readonly string[],
  specifications: readonly StoreSpecification[],
): ExportTargetSnapshot[] {
  const targets: ExportTargetSnapshot[] = [];
  for (const targetId of targetIds) {
    let found: { target: StoreTarget; specification: StoreSpecification } | undefined;
    for (const specification of specifications) {
      const target = specification.targets.find((candidate) => candidate.id === targetId);
      if (target) {
        found = { target, specification };
        break;
      }
    }
    if (!found) {
      throw new ValidationError('Unknown store target.', { targetId });
    }
    targets.push({
      target: found.target,
      specificationId: found.specification.id,
      specificationVersion: found.specification.version,
      storeName: found.specification.name,
    });
  }
  return targets;
}

function specificationSnapshots(
  targets: readonly ExportTargetSnapshot[],
  specifications: readonly StoreSpecification[],
) {
  const ids = new Set(targets.map((entry) => entry.specificationId));
  return [...ids].map((id) => {
    const specification = specifications.find((candidate) => candidate.id === id);
    if (!specification) throw new Error(`Missing store specification ${id}.`);
    return {
      id: specification.id,
      storeId: specification.storeId,
      name: specification.name,
      version: specification.version,
      verifiedAt: specification.verifiedAt,
    };
  });
}

export type CreateExportInput = ExportRequest & { releaseId: string };

export async function createExportJob(userId: string, raw: unknown): Promise<ExportJobSummary> {
  const parsed = exportRequestSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ValidationError('Check the export options.', parsed.error.flatten());
  }
  const request = parsed.data;
  const database = await db();

  const releaseRows = await database
    .select({
      release: releases,
      project: projects,
      app: apps,
      role: workspaceMembers.role,
    })
    .from(releases)
    .innerJoin(projects, eq(releases.projectId, projects.id))
    .innerJoin(apps, eq(projects.appId, apps.id))
    .innerJoin(workspaceMembers, eq(workspaceMembers.workspaceId, projects.workspaceId))
    .where(and(eq(releases.id, request.releaseId), eq(workspaceMembers.userId, userId)))
    .limit(1);
  const access = releaseRows[0];
  if (!access) throw new AuthorizationError('Release not found.');
  await requireWorkspaceMembership(userId, access.project.workspaceId, [
    'owner',
    'admin',
    'editor',
  ]);
  enforceRateLimit({
    key: `export:${access.project.workspaceId}:${userId}`,
    limit: env.APPORA_EXPORT_RATE_LIMIT,
    windowMs: 60 * 1000,
    message: 'Export creation limit reached. Wait a moment before starting another batch.',
  });
  const active = await database
    .select({ id: exportJobs.id })
    .from(exportJobs)
    .where(
      and(
        eq(exportJobs.workspaceId, access.project.workspaceId),
        eq(exportJobs.createdBy, userId),
        inArray(exportJobs.status, ['queued', 'processing']),
      ),
    )
    .limit(env.APPORA_MAX_ACTIVE_EXPORTS_PER_USER + 1);
  if (active.length >= env.APPORA_MAX_ACTIVE_EXPORTS_PER_USER) {
    throw new RateLimitError(
      60,
      `You already have ${active.length} export jobs in progress. Wait for one to finish or cancel it.`,
    );
  }

  const revisionRows = await database
    .select()
    .from(designRevisions)
    .where(eq(designRevisions.releaseId, request.releaseId))
    .orderBy(desc(designRevisions.revision))
    .limit(1);
  const revision = revisionRows[0];
  if (!revision) throw new ValidationError('This release has no saved document to export.');

  if (request.idempotencyKey) {
    const existing = await database
      .select()
      .from(exportJobs)
      .where(
        and(
          eq(exportJobs.workspaceId, access.project.workspaceId),
          eq(exportJobs.idempotencyKey, request.idempotencyKey),
        ),
      )
      .limit(1);
    if (existing[0]) return syncExportJob(existing[0]);
  }

  const referenced = collectAssetIds(revision.document);
  const assetRows =
    referenced.length > 0
      ? await database
          .select()
          .from(assets)
          .where(
            and(
              eq(assets.workspaceId, access.project.workspaceId),
              isNull(assets.deletedAt),
              inArray(assets.id, referenced),
            ),
          )
      : [];
  const fontRows = await database
    .select()
    .from(fontAssets)
    .where(eq(fontAssets.workspaceId, access.project.workspaceId));

  const activeSpecifications = await listPublicStoreSpecifications();
  const targets = resolveTargets(request.targetIds, activeSpecifications);
  if (targets.length === 0) throw new ValidationError('Select at least one store target.');
  const specifications = specificationSnapshots(targets, activeSpecifications);
  const jobId = createId('exp');
  const createdAt = new Date();
  const snapshot: ExportSnapshot = {
    version: 1,
    jobId,
    workspaceId: access.project.workspaceId,
    projectId: access.project.id,
    projectName: access.project.name,
    appId: access.app.id,
    appName: access.app.name,
    appPlatform: access.app.platform,
    releaseId: access.release.id,
    releaseVersion: access.release.version,
    releaseName: access.release.name,
    revisionId: revision.id,
    revision: revision.revision,
    createdBy: userId,
    createdAt: createdAt.toISOString(),
    document: revision.document,
    assets: assetRows.map((asset) => ({
      id: asset.id,
      kind: asset.kind,
      storageKey: asset.storageKey,
      mimeType: asset.mimeType,
      width: asset.width,
      height: asset.height,
      byteSize: asset.byteSize,
      sha256: asset.sha256,
      originalName: asset.originalName,
    })),
    fonts: fontRows.map((font) => ({
      id: font.id,
      family: font.family,
      weight: font.weight,
      style: font.style,
      storageKey: font.storageKey,
      mimeType: font.mimeType,
      byteSize: font.byteSize,
    })),
    request,
    specifications,
    targets,
  };

  const presetIdsByArtboard = Object.fromEntries(
    snapshot.document.artboards.map((artboard) => [artboard.id, artboard.devicePresetId]),
  );
  const checks = validateExportInput({
    document: snapshot.document,
    assets: snapshot.assets,
    fonts: snapshot.fonts,
    request,
    targets,
    specifications,
    appPlatform: snapshot.appPlatform,
    presetIdsByArtboard,
  });

  if (!checks.ok) {
    throw new ValidationError('Fix the blocking issues before exporting.', {
      issues: checks.issues,
      blockers: checks.blockers,
      warnings: checks.warnings,
      notes: checks.notes,
      fileCount: checks.fileCount,
    });
  }

  const plan = buildExportPlan(snapshot);
  if (plan.length > env.APPORA_MAX_EXPORT_FILES) {
    throw new ValidationError(
      `This export produces ${plan.length} files; the operational budget is ${env.APPORA_MAX_EXPORT_FILES}. Split the batch into smaller target or locale selections.`,
    );
  }
  const totalPixels = plan.reduce((sum, item) => sum + item.width * item.height, 0);
  if (totalPixels > env.APPORA_MAX_EXPORT_PIXELS) {
    throw new ValidationError(
      `This export would render ${Math.round(totalPixels / 1_000_000)} megapixels; reduce the number of targets or locales.`,
    );
  }
  const dependenciesFor = (source: ExportSnapshot) =>
    Object.fromEntries(
      buildExportPlan(source).map((item) => [
        item.path,
        computeOutputDependencyHash({
          document: source.document,
          artboardId: item.artboardId,
          locale: item.locale,
          targetId: item.targetId,
          specificationVersion: item.specificationVersion,
          format: item.format,
          quality: item.quality,
          width: item.width,
          height: item.height,
          rendererVersion: RENDERER_VERSION,
          assets: source.assets.map((asset) => ({ id: asset.id, sha256: asset.sha256 })),
          fonts: source.fonts.map((font) => ({
            id: font.id,
            family: font.family,
            weight: font.weight,
            style: font.style,
            hash: `${font.id}:${font.byteSize}`,
          })),
        }),
      ]),
    );
  const dependencyHashes = dependenciesFor(snapshot);
  snapshot.dependencyHashes = dependencyHashes;

  if (request.baselineJobId) {
    const baselineRow = await requireExportAccess(userId, request.baselineJobId);
    if (baselineRow.projectId !== access.project.id) {
      throw new ValidationError('The baseline export belongs to a different project.');
    }
    const baseline = await syncExportJob(baselineRow);
    if (baseline.status !== 'completed' || !baseline.manifest) {
      throw new ValidationError('The baseline export is not completed with a manifest.');
    }
    const baselineSnapshot = baselineRow.snapshot;
    const baselineHashes = dependenciesFor(baselineSnapshot);
    const baselineFiles = new Map(baseline.manifest.files.map((file) => [file.path, file]));
    const reuse: NonNullable<ExportSnapshot['reuse']> = [];
    for (const item of plan) {
      if (dependencyHashes[item.path] !== baselineHashes[item.path]) continue;
      const file = baselineFiles.get(item.path);
      if (!file) continue;
      reuse.push({
        path: item.path,
        baselineJobId: baselineRow.id,
        checksum: file.sha256,
        bytes: file.bytes,
        format: file.format,
        width: file.width,
        height: file.height,
      });
    }
    snapshot.reuse = reuse;
  }

  const { snapshot: snapshotKey } = exportJobPaths(jobId);
  await putObject(snapshotKey, Buffer.from(`${JSON.stringify(snapshot)}\n`));
  const expiresAt = new Date(createdAt.getTime() + RETENTION_DAYS * 24 * 60 * 60 * 1000);

  const inserted = await database
    .insert(exportJobs)
    .values({
      id: jobId,
      workspaceId: snapshot.workspaceId,
      projectId: snapshot.projectId,
      releaseId: snapshot.releaseId,
      revisionId: snapshot.revisionId,
      createdBy: userId,
      status: 'queued',
      progress: 0,
      request,
      snapshot,
      specificationVersions: snapshot.specifications.map(
        (specification) => `${specification.id}@${specification.version}`,
      ),
      fileCount: checks.fileCount,
      checks,
      baselineJobId: request.baselineJobId ?? null,
      reusedFileCount: snapshot.reuse?.length ?? 0,
      idempotencyKey: request.idempotencyKey ?? null,
      expiresAt,
    })
    .returning();
  const row = inserted[0];
  if (!row) throw new Error('Export job insert returned no row.');

  try {
    await enqueueExport(jobId);
    // Opportunistic retention enforcement: completed outputs past their
    // expiresAt are deleted without blocking this request.
    void pruneExpiredExports().catch((error: unknown) => {
      console.warn('[appora] Export retention sweep failed', error);
    });
  } catch (error) {
    await database
      .update(exportJobs)
      .set({
        status: 'failed',
        error: error instanceof Error ? error.message : 'Could not enqueue the export.',
        updatedAt: new Date(),
      })
      .where(eq(exportJobs.id, jobId));
    throw error;
  }

  return summary(row);
}

async function readResult(jobId: string): Promise<ExportResultFile | null> {
  const { result } = exportJobPaths(jobId);
  const bytes = await getObjectOrNull(result);
  if (!bytes) return null;
  try {
    const parsed = JSON.parse(bytes.toString('utf8')) as ExportResultFile;
    if (parsed.version !== 1 || parsed.jobId !== jobId) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Reconciles the database index with the worker's immutable result file. The
 * worker never needs database access, so local PGlite runs and production
 * PostgreSQL workers share the same code path.
 */
export async function syncExportJob(row: ExportJobRow): Promise<ExportJobSummary> {
  const result = await readResult(row.id);
  if (!result) return summary(row);
  const database = await db();
  const completedAt = toDate(result.completedAt);
  const changed =
    row.status !== result.status ||
    row.progress !== result.progress ||
    row.zipBytes !== (result.zipBytes ?? null) ||
    row.error !== (result.error ?? null) ||
    row.zipChecksum !== (result.zipChecksum ?? null);

  let next = row;
  if (changed) {
    const updated = await database
      .update(exportJobs)
      .set({
        status: result.status,
        progress: result.progress,
        checks: result.checks,
        manifest: result.manifest ?? null,
        zipKey: result.zipKey ?? null,
        zipBytes: result.zipBytes ?? null,
        zipChecksum: result.zipChecksum ?? null,
        error: result.error ?? null,
        resultKey: result.zipKey ? exportJobPaths(row.id).result : null,
        startedAt: row.startedAt ?? toDate(result.startedAt),
        completedAt,
        reusedFileCount: result.files.filter((file) => file.reused).length,
        updatedAt: new Date(),
      })
      .where(eq(exportJobs.id, row.id))
      .returning();
    next = updated[0] ?? row;
  }

  if (result.files.length > 0) {
    const existing = await database
      .select({ id: exportFiles.id })
      .from(exportFiles)
      .where(eq(exportFiles.jobId, row.id));
    if (existing.length !== result.files.length) {
      await database.transaction(async (tx) => {
        await tx.delete(exportFiles).where(eq(exportFiles.jobId, row.id));
        if (result.files.length > 0) {
          const manifestByPath = new Map(
            (result.manifest?.files ?? []).map((file) => [file.path, file]),
          );
          await tx.insert(exportFiles).values(
            result.files.map((file) => {
              const manifestFile = manifestByPath.get(file.path);
              return {
                id: createId('expf'),
                jobId: row.id,
                path: file.path,
                order: file.order,
                storeId: manifestFile?.storeId ?? file.path.split('/')[0] ?? 'unknown',
                targetId: manifestFile?.targetId ?? '',
                locale: manifestFile?.locale ?? row.request.locale,
                format: file.format,
                width: file.width,
                height: file.height,
                byteSize: file.bytes,
                checksum: file.checksum,
              };
            }),
          );
        }
      });
    }
  }

  return summary(next, result);
}

export async function listExportJobs(
  userId: string,
  filter: { projectId?: string; releaseId?: string },
): Promise<ExportJobSummary[]> {
  const database = await db();
  const conditions = [eq(workspaceMembers.userId, userId)];
  if (filter.releaseId) conditions.push(eq(exportJobs.releaseId, filter.releaseId));
  if (filter.projectId) conditions.push(eq(exportJobs.projectId, filter.projectId));
  const rows = await database
    .select({ job: exportJobs })
    .from(exportJobs)
    .innerJoin(workspaceMembers, eq(workspaceMembers.workspaceId, exportJobs.workspaceId))
    .where(and(...conditions))
    .orderBy(desc(exportJobs.createdAt))
    .limit(25);
  return Promise.all(rows.map((entry) => syncExportJob(entry.job)));
}

export type AdminExportJobSummary = ExportJobSummary & {
  workspaceId: string;
  workspaceName: string;
  ownerEmail: string | null;
};

/** Platform administrators see every export job without workspace membership. */
export async function adminListExportJobs(limit = 60): Promise<AdminExportJobSummary[]> {
  const database = await db();
  const rows = await database
    .select({ job: exportJobs })
    .from(exportJobs)
    .orderBy(desc(exportJobs.createdAt))
    .limit(Math.min(Math.max(limit, 1), 200));
  const synced = await Promise.all(rows.map((entry) => syncExportJob(entry.job)));
  const workspaceIds = [...new Set(rows.map((entry) => entry.job.workspaceId))];
  const workspaceRows =
    workspaceIds.length === 0
      ? []
      : await database
          .select({
            id: workspaces.id,
            name: workspaces.name,
            email: users.email,
          })
          .from(workspaces)
          .innerJoin(users, eq(workspaces.ownerId, users.id))
          .where(inArray(workspaces.id, workspaceIds));
  const byId = new Map(workspaceRows.map((row) => [row.id, row]));
  return synced.map((summary, index) => {
    const job = rows[index]!.job;
    const workspace = byId.get(job.workspaceId);
    return {
      ...summary,
      workspaceId: job.workspaceId,
      workspaceName: workspace?.name ?? job.workspaceId,
      ownerEmail: workspace?.email ?? null,
    };
  });
}

export async function getExportJob(userId: string, jobId: string): Promise<ExportJobSummary> {
  const row = await requireExportAccess(userId, jobId);
  return syncExportJob(row);
}

async function cancelExportRow(row: ExportJobRow): Promise<ExportJobSummary> {
  if (row.status === 'completed') {
    throw new ConflictError('This export already completed and cannot be cancelled.');
  }
  if (row.status === 'cancelled') return syncExportJob(row);

  const database = await db();
  await removeQueuedExport(row.id);
  await putObject(exportJobPaths(row.id).cancel, Buffer.from('cancel\n'));
  if (row.status === 'queued') {
    const updated = await database
      .update(exportJobs)
      .set({
        status: 'cancelled',
        cancelRequested: true,
        completedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(exportJobs.id, row.id))
      .returning();
    await deleteObject(exportJobPaths(row.id).zip).catch(() => undefined);
    return summary(updated[0] ?? row);
  }

  const updated = await database
    .update(exportJobs)
    .set({ cancelRequested: true, updatedAt: new Date() })
    .where(eq(exportJobs.id, row.id))
    .returning();
  return summary(updated[0] ?? row);
}

export async function cancelExportJob(userId: string, jobId: string): Promise<ExportJobSummary> {
  const row = await requireExportAccess(userId, jobId);
  return cancelExportRow(row);
}

export async function cancelExportJobAsAdmin(jobId: string): Promise<ExportJobSummary> {
  const database = await db();
  const rows = await database.select().from(exportJobs).where(eq(exportJobs.id, jobId)).limit(1);
  const row = rows[0];
  if (!row) throw new AuthorizationError('Export job not found.');
  return cancelExportRow(row);
}

async function retryExportRow(row: ExportJobRow): Promise<ExportJobSummary> {
  if (row.status === 'completed') {
    throw new ConflictError('This export already completed.');
  }
  if (row.status === 'processing') {
    throw new ConflictError('Wait for the current export attempt to stop before retrying.');
  }
  const paths = exportJobPaths(row.id);
  await Promise.all([
    deleteObject(paths.result).catch(() => undefined),
    deleteObject(paths.cancel).catch(() => undefined),
    deleteObject(paths.zip).catch(() => undefined),
  ]);
  const database = await db();
  const updated = await database
    .update(exportJobs)
    .set({
      status: 'queued',
      progress: 0,
      error: null,
      cancelRequested: false,
      completedAt: null,
      startedAt: null,
      manifest: null,
      zipKey: null,
      zipBytes: null,
      zipChecksum: null,
      updatedAt: new Date(),
    })
    .where(eq(exportJobs.id, row.id))
    .returning();
  await enqueueExport(row.id);
  const job = updated[0];
  if (!job) throw new Error('Export job update returned no row.');
  return summary(job);
}

export async function retryExportJob(userId: string, jobId: string): Promise<ExportJobSummary> {
  const row = await requireExportAccess(userId, jobId);
  return retryExportRow(row);
}

export async function retryExportJobAsAdmin(jobId: string): Promise<ExportJobSummary> {
  const database = await db();
  const rows = await database.select().from(exportJobs).where(eq(exportJobs.id, jobId)).limit(1);
  const row = rows[0];
  if (!row) throw new AuthorizationError('Export job not found.');
  return retryExportRow(row);
}

export async function readExportZip(
  userId: string,
  jobId: string,
): Promise<{ bytes: Buffer; filename: string }> {
  const row = await requireExportAccess(userId, jobId);
  const synced = await syncExportJob(row);
  if (synced.status !== 'completed') {
    throw new ConflictError('This export is not complete yet.');
  }
  const paths = exportJobPaths(jobId);
  const bytes = await getObject(paths.zip);
  const name =
    `${row.snapshot.projectName}-${row.snapshot.releaseVersion}-revision-${row.snapshot.revision}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  return { bytes, filename: `${name || 'appora-export'}.zip` };
}

/** Deletes expired output while keeping the job index for audit history. */
export async function pruneExpiredExports(now = new Date()): Promise<number> {
  const database = await db();
  const rows = await database
    .select({ id: exportJobs.id, zipKey: exportJobs.zipKey })
    .from(exportJobs)
    .where(and(eq(exportJobs.status, 'completed'), lt(exportJobs.expiresAt, now)));
  for (const row of rows) {
    if (row.zipKey) await deleteObject(row.zipKey).catch(() => undefined);
    await deleteObject(exportJobPaths(row.id).result).catch(() => undefined);
    await database
      .update(exportJobs)
      .set({ zipKey: null, resultKey: null, updatedAt: new Date() })
      .where(eq(exportJobs.id, row.id));
  }
  return rows.length;
}

/** Exposed for tests that need the parsed immutable snapshot. */
export function parseSnapshot(value: unknown): ExportSnapshot {
  const parsed = exportSnapshotSchema.safeParse(value);
  if (!parsed.success)
    throw new ValidationError('Invalid export snapshot.', parsed.error.flatten());
  return parsed.data;
}
