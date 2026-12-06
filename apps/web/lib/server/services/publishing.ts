import 'server-only';
import { createHash } from 'node:crypto';
import { createId } from '@appora/design-document';
import {
  apps,
  publishJobs,
  publishTargets,
  storeConnections,
  workspaceMembers,
  type PublishJobRow,
  type PublishTargetRow,
} from '@appora/database';
import {
  buildPublishPlan,
  publishPreviewRequestSchema,
  publishRequestSchema,
  type PublishPlan,
  type PublishPreviewRequest,
  type PublishRequest,
} from '@appora/publish-core';
import { readZipEntries } from '@appora/export-core';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { env } from '@/lib/env';
import { db } from '../db';
import { AuthorizationError, ConflictError, ValidationError } from '../errors';
import { getObject } from '../storage';
import { enforceRateLimit } from '../rate-limit';
import { requireExportAccess, syncExportJob, type ExportJobSummary } from './exports';
import { recordAuditEvent, type AuditActor } from './audit';
import { requireWorkspaceMembership } from './users';
import {
  findConnectionApp,
  getCachedInventory,
  refreshStoreInventory,
  requireStoreConnectionAccess,
} from './store-connections';
import { enqueuePublish, resumeStalePublishJobs } from '../publish-runner';

export type PublishTargetSummary = {
  id: string;
  groupKey: string;
  targetId: string;
  deviceClass: string;
  displayType: string;
  storeLocale: string;
  status: PublishTargetRow['status'];
  totalOperations: number;
  completedOperations: number;
  failedOperations: number;
  error: string | null;
  startedAt: Date | null;
  completedAt: Date | null;
};

export type PublishJobSummary = {
  id: string;
  workspaceId: string;
  projectId: string;
  releaseId: string;
  exportJobId: string;
  connectionId: string;
  storeId: PublishPlan['storeId'];
  status: PublishJobRow['status'];
  progress: number;
  plan: PublishPlan;
  targets: PublishTargetSummary[];
  error: string | null;
  cancelRequested: boolean;
  retryCount: number;
  maxAttempts: number;
  createdAt: Date;
  startedAt: Date | null;
  completedAt: Date | null;
};

function targetSummary(row: PublishTargetRow): PublishTargetSummary {
  return {
    id: row.id,
    groupKey: row.groupKey,
    targetId: row.targetId,
    deviceClass: row.deviceClass,
    displayType: row.displayType,
    storeLocale: row.storeLocale,
    status: row.status,
    totalOperations: row.totalOperations,
    completedOperations: row.completedOperations,
    failedOperations: row.failedOperations,
    error: row.error,
    startedAt: row.startedAt,
    completedAt: row.completedAt,
  };
}

export async function listTargetRows(jobId: string): Promise<PublishTargetRow[]> {
  const database = await db();
  return database
    .select()
    .from(publishTargets)
    .where(eq(publishTargets.jobId, jobId))
    .orderBy(publishTargets.createdAt);
}

export async function publishJobSummary(row: PublishJobRow): Promise<PublishJobSummary> {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    projectId: row.projectId,
    releaseId: row.releaseId,
    exportJobId: row.exportJobId,
    connectionId: row.connectionId,
    storeId: row.plan.storeId,
    status: row.status,
    progress: row.progress,
    plan: row.plan,
    targets: (await listTargetRows(row.id)).map(targetSummary),
    error: row.error,
    cancelRequested: row.cancelRequested,
    retryCount: row.retryCount,
    maxAttempts: row.maxAttempts,
    createdAt: row.createdAt,
    startedAt: row.startedAt,
    completedAt: row.completedAt,
  };
}

export async function requirePublishJobAccess(
  userId: string,
  jobId: string,
): Promise<PublishJobRow> {
  const database = await db();
  const rows = await database
    .select({ job: publishJobs })
    .from(publishJobs)
    .innerJoin(workspaceMembers, eq(workspaceMembers.workspaceId, publishJobs.workspaceId))
    .where(and(eq(publishJobs.id, jobId), eq(workspaceMembers.userId, userId)))
    .limit(1);
  const job = rows[0]?.job;
  if (!job) throw new AuthorizationError('Publish job not found.');
  return job;
}

type PlanContext = {
  exportRow: Awaited<ReturnType<typeof requireExportAccess>>;
  exportSummary: ExportJobSummary;
  connection: Awaited<ReturnType<typeof requireStoreConnectionAccess>>['connection'];
  mapping: { remoteAppId: string; remoteAppName: string };
  plan: PublishPlan;
};

async function readExportZip(zipKey: string): Promise<Map<string, Uint8Array>> {
  const bytes = await getObject(zipKey);
  const result = readZipEntries(new Uint8Array(bytes), {
    maxTotalBytes: 512 * 1024 * 1024,
    maxEntries: env.APPORA_MAX_EXPORT_FILES + 10,
    maxEntryBytes: 40 * 1024 * 1024,
  });
  return new Map(result.files.map((file) => [file.name, file.data]));
}

function digest(algorithm: 'sha256' | 'sha1' | 'md5', bytes: Uint8Array): string {
  return createHash(algorithm).update(bytes).digest('hex');
}

async function buildPlanContext(
  user: { id: string; email: string },
  input: PublishPreviewRequest | PublishRequest,
  mode: 'preview' | 'create',
): Promise<PlanContext> {
  const exportRow = await requireExportAccess(user.id, input.exportJobId);
  const exportSummary = await syncExportJob(exportRow);
  if (exportSummary.status !== 'completed' || !exportSummary.manifest) {
    throw new ValidationError('Choose a completed export with an immutable manifest.');
  }
  if (!exportRow.zipKey) {
    throw new ValidationError('The export archive is no longer available. Create a new export.');
  }
  if (exportRow.snapshot.appId !== input.appId) {
    throw new ValidationError('The selected app does not match the export snapshot.');
  }

  const { connection } = await requireStoreConnectionAccess(user.id, input.connectionId);
  await requireWorkspaceMembership(user.id, connection.workspaceId, ['owner', 'admin', 'editor']);
  if (connection.workspaceId !== exportRow.workspaceId) {
    throw new ValidationError('The connection and export belong to different workspaces.');
  }
  if (connection.status === 'revoked') {
    throw new ValidationError('This store connection is revoked. Reconnect before publishing.');
  }
  if (connection.status !== 'connected') {
    throw new ValidationError('Verify this store connection before publishing.');
  }
  const mapping = await findConnectionApp(input.connectionId, input.appId);
  if (!mapping) {
    throw new ValidationError('Map this local app to a remote store app before publishing.');
  }
  if (
    connection.storeId === 'google-play' &&
    !input.listingId.startsWith(`${mapping.remoteAppId}:`)
  ) {
    throw new ValidationError(
      'The selected Google Play listing does not belong to the mapped package. Load the listings again.',
    );
  }

  const database = await db();
  const appRows = await database.select().from(apps).where(eq(apps.id, input.appId)).limit(1);
  const app = appRows[0];
  if (!app) throw new ValidationError('The local app no longer exists.');

  const listing = {
    remoteAppId: mapping.remoteAppId,
    remoteAppName: mapping.remoteAppName,
    listingId: input.listingId,
    listingName: input.listingName,
  };

  let inventory;
  if (mode === 'preview') {
    inventory = await refreshStoreInventory(user.id, input.connectionId, listing);
  } else {
    inventory = await getCachedInventory(input.connectionId, mapping.remoteAppId, input.listingId);
    if (!inventory) {
      throw new ConflictError(
        'The listing inventory has not been reviewed. Load the review again.',
      );
    }
    const ageMs = Date.now() - new Date(inventory.fetchedAt).getTime();
    if (ageMs > env.APPORA_PUBLISH_INVENTORY_TTL_SECONDS * 1000) {
      throw new ConflictError('The listing inventory is stale. Load the review again.');
    }
  }

  const zipFiles = await readExportZip(exportRow.zipKey);
  const files = exportSummary.manifest.files.map((file) => {
    const bytes = zipFiles.get(file.path);
    if (!bytes) {
      throw new ValidationError(`The export archive is missing ${file.path}.`);
    }
    const sha256 = digest('sha256', bytes);
    if (file.sha256 && file.sha256 !== sha256) {
      throw new ValidationError(`The export archive failed an integrity check for ${file.path}.`);
    }
    return {
      path: file.path,
      order: file.order,
      targetId: file.targetId,
      deviceClass: file.deviceClass,
      storeId: file.storeId,
      locale: file.locale,
      storeLocale: file.storeLocale,
      artboardId: file.artboardId,
      artboardName: file.artboardName,
      width: file.width,
      height: file.height,
      format: file.format,
      bytes: bytes.byteLength,
      sha256,
      md5: digest('md5', bytes),
      sha1: digest('sha1', bytes),
    };
  });

  const plan = buildPublishPlan({
    createdAt: exportRow.snapshot.createdAt,
    exportJobId: exportRow.id,
    exportSnapshot: {
      revisionId: exportRow.snapshot.revisionId,
      revision: exportRow.snapshot.revision,
      releaseId: exportRow.snapshot.releaseId,
      releaseVersion: exportRow.snapshot.releaseVersion,
      zipChecksum: exportRow.zipChecksum,
      projectName: exportRow.snapshot.projectName,
    },
    files,
    connectionId: input.connectionId,
    storeId: connection.storeId,
    localAppId: app.id,
    localAppName: app.name,
    listing,
    targetIds: input.targetIds,
    locales: input.locales,
    strategy: input.strategy,
    inventory,
  });

  return { exportRow, exportSummary, connection, mapping, plan };
}

export async function previewPublishPlan(
  user: { id: string; email: string },
  raw: unknown,
): Promise<PublishPlan> {
  const parsed = publishPreviewRequestSchema.safeParse(raw);
  if (!parsed.success)
    throw new ValidationError('Check the publish scope.', parsed.error.flatten());
  const context = await buildPlanContext(user, parsed.data, 'preview');
  return context.plan;
}

function auditActor(user: { id: string; email: string }): AuditActor {
  return { id: user.id, email: user.email };
}

export async function createPublishJob(
  user: { id: string; email: string },
  raw: unknown,
): Promise<PublishJobSummary> {
  const parsed = publishRequestSchema.safeParse(raw);
  if (!parsed.success)
    throw new ValidationError('Check the publish request.', parsed.error.flatten());
  const request = parsed.data;
  const context = await buildPlanContext(user, request, 'create');
  const { plan, exportRow, connection } = context;

  const database = await db();
  // Idempotency wins even when the remote inventory has moved on since review.
  if (request.idempotencyKey) {
    const existing = await database
      .select()
      .from(publishJobs)
      .where(
        and(
          eq(publishJobs.workspaceId, exportRow.workspaceId),
          eq(publishJobs.idempotencyKey, request.idempotencyKey),
        ),
      )
      .limit(1);
    if (existing[0]) return publishJobSummary(existing[0]);
  }

  if (plan.blockers.length > 0) {
    throw new ValidationError('Resolve the blocking publish issues first.', {
      blockers: plan.blockers,
    });
  }
  if (plan.groups.length > env.APPORA_PUBLISH_MAX_TARGETS) {
    throw new ValidationError(
      `This publish touches ${plan.groups.length} target/local groups; the operational limit is ${env.APPORA_PUBLISH_MAX_TARGETS}.`,
    );
  }
  if (plan.planHash !== request.planHash) {
    throw new ConflictError(
      'The reviewed publish plan changed. Load the review again before confirming external changes.',
      { expected: plan.planHash },
    );
  }

  await requireWorkspaceMembership(user.id, exportRow.workspaceId, ['owner', 'admin', 'editor']);
  enforceRateLimit({
    key: `publish:${exportRow.workspaceId}:${user.id}`,
    limit: env.APPORA_PUBLISH_RATE_LIMIT,
    windowMs: 60 * 1000,
    message: 'Publish limit reached. Wait a moment before confirming another external change.',
  });
  const active = await database
    .select({ id: publishJobs.id })
    .from(publishJobs)
    .where(
      and(
        eq(publishJobs.workspaceId, exportRow.workspaceId),
        eq(publishJobs.createdBy, user.id),
        inArray(publishJobs.status, ['queued', 'processing']),
      ),
    )
    .limit(2);
  if (active.length >= 1) {
    throw new ConflictError('Wait for the current publish job to finish before starting another.');
  }

  const connectionRows = await database
    .select()
    .from(storeConnections)
    .where(eq(storeConnections.id, connection.id))
    .limit(1);
  if (!connectionRows[0]) throw new AuthorizationError('Store connection not found.');

  const jobId = createId('pub');
  const inserted = await database
    .insert(publishJobs)
    .values({
      id: jobId,
      workspaceId: exportRow.workspaceId,
      projectId: exportRow.projectId,
      releaseId: exportRow.releaseId,
      exportJobId: exportRow.id,
      connectionId: connection.id,
      createdBy: user.id,
      status: 'queued',
      progress: 0,
      request,
      plan,
      planHash: plan.planHash,
      maxAttempts: env.APPORA_PUBLISH_MAX_ATTEMPTS,
      idempotencyKey: request.idempotencyKey ?? null,
    })
    .returning();
  const job = inserted[0];
  if (!job) throw new Error('Publish job insert returned no row.');

  await database.insert(publishTargets).values(
    plan.groups.map((group) => ({
      id: createId('pbt'),
      jobId,
      groupKey: group.key,
      targetId: group.targetId,
      deviceClass: group.deviceClass,
      displayType: group.displayType,
      storeLocale: group.storeLocale,
      status: 'pending' as const,
      totalOperations: plan.operations.filter(
        (operation) => operation.groupKey === group.key && operation.action !== 'unchanged',
      ).length,
      remoteGroupId: group.remoteGroupId ?? null,
    })),
  );

  await recordAuditEvent({
    actor: auditActor(user),
    workspaceId: exportRow.workspaceId,
    action: 'publish_job.created',
    entityType: 'publish_job',
    entityId: jobId,
    summary: `Confirmed a ${plan.strategy} publish of ${plan.counts.total} remote changes.`,
    metadata: {
      storeId: plan.storeId,
      connectionId: connection.id,
      exportJobId: exportRow.id,
      planHash: plan.planHash,
      counts: plan.counts,
      reversible: plan.reversible,
    },
  });

  enqueuePublish(jobId);
  return publishJobSummary(job);
}

export async function listPublishJobs(
  userId: string,
  filter: {
    workspaceId?: string;
    projectId?: string;
    releaseId?: string;
    exportJobId?: string;
  } = {},
): Promise<PublishJobSummary[]> {
  const database = await db();
  const conditions = [eq(workspaceMembers.userId, userId)];
  if (filter.workspaceId) conditions.push(eq(publishJobs.workspaceId, filter.workspaceId));
  if (filter.projectId) conditions.push(eq(publishJobs.projectId, filter.projectId));
  if (filter.releaseId) conditions.push(eq(publishJobs.releaseId, filter.releaseId));
  if (filter.exportJobId) conditions.push(eq(publishJobs.exportJobId, filter.exportJobId));
  const rows = await database
    .select({ job: publishJobs })
    .from(publishJobs)
    .innerJoin(workspaceMembers, eq(workspaceMembers.workspaceId, publishJobs.workspaceId))
    .where(and(...conditions))
    .orderBy(desc(publishJobs.createdAt))
    .limit(25);
  // Recover jobs whose process stopped mid-flight when the operator next
  // opens the publishing page; the update is bounded and idempotent.
  void resumeStalePublishJobs().catch(() => undefined);
  return Promise.all(rows.map((row) => publishJobSummary(row.job)));
}

export async function getPublishJob(userId: string, jobId: string): Promise<PublishJobSummary> {
  const row = await requirePublishJobAccess(userId, jobId);
  return publishJobSummary(row);
}

export async function retryPublishJob(
  user: { id: string; email: string },
  jobId: string,
): Promise<PublishJobSummary> {
  const row = await requirePublishJobAccess(user.id, jobId);
  if (row.status === 'queued' || row.status === 'processing') {
    throw new ConflictError('This publish job is already running.');
  }
  if (row.status === 'completed') throw new ConflictError('This publish job already completed.');
  const request = row.request;
  const context = await buildPlanContext(
    user,
    {
      ...request,
      listingName: row.plan.listingName,
      planHash: row.planHash,
    },
    'preview',
  );
  if (context.plan.blockers.length > 0) {
    throw new ValidationError('The refreshed publish plan has blocking issues.', {
      blockers: context.plan.blockers,
    });
  }
  const database = await db();
  const [updated] = await database
    .update(publishJobs)
    .set({
      status: 'queued',
      progress: 0,
      plan: context.plan,
      planHash: context.plan.planHash,
      error: null,
      cancelRequested: false,
      retryCount: row.retryCount + 1,
      startedAt: null,
      completedAt: null,
      nextAttemptAt: null,
      updatedAt: new Date(),
    })
    .where(eq(publishJobs.id, jobId))
    .returning();
  if (!updated) throw new Error('Publish job update returned no row.');
  await database.delete(publishTargets).where(eq(publishTargets.jobId, jobId));
  await database.insert(publishTargets).values(
    context.plan.groups.map((group) => ({
      id: createId('pbt'),
      jobId,
      groupKey: group.key,
      targetId: group.targetId,
      deviceClass: group.deviceClass,
      displayType: group.displayType,
      storeLocale: group.storeLocale,
      status: 'pending' as const,
      totalOperations: context.plan.operations.filter(
        (operation) => operation.groupKey === group.key && operation.action !== 'unchanged',
      ).length,
      remoteGroupId: group.remoteGroupId ?? null,
    })),
  );
  await recordAuditEvent({
    actor: auditActor(user),
    workspaceId: row.workspaceId,
    action: 'publish_job.retried',
    entityType: 'publish_job',
    entityId: jobId,
    summary: 'Re-reviewed and re-queued a failed publish job.',
    metadata: {
      previousPlanHash: row.planHash,
      planHash: context.plan.planHash,
      counts: context.plan.counts,
    },
  });
  enqueuePublish(jobId);
  return publishJobSummary(updated);
}

export async function cancelPublishJob(
  user: { id: string; email: string },
  jobId: string,
): Promise<PublishJobSummary> {
  const row = await requirePublishJobAccess(user.id, jobId);
  if (row.status === 'completed' || row.status === 'partial' || row.status === 'failed') {
    throw new ConflictError('This publish job has already finished.');
  }
  const database = await db();
  const [updated] = await database
    .update(publishJobs)
    .set({
      cancelRequested: true,
      status: row.status === 'queued' ? 'cancelled' : row.status,
      completedAt: row.status === 'queued' ? new Date() : row.completedAt,
      updatedAt: new Date(),
    })
    .where(eq(publishJobs.id, jobId))
    .returning();
  if (!updated) throw new Error('Publish job update returned no row.');
  await recordAuditEvent({
    actor: auditActor(user),
    workspaceId: row.workspaceId,
    action: 'publish_job.cancelled',
    entityType: 'publish_job',
    entityId: jobId,
    summary:
      row.status === 'queued'
        ? 'Cancelled a queued publish job before any remote change.'
        : 'Requested cancellation; completed remote changes cannot be rolled back.',
    metadata: { status: row.status },
  });
  return publishJobSummary(updated);
}
