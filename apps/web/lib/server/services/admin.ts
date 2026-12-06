import 'server-only';
import {
  assets,
  contentBlocks,
  designRevisions,
  exportJobs,
  projects,
  releases,
  templates,
  users,
  workspaceMembers,
  workspaces,
} from '@appora/database';
import { count, desc, eq, isNull } from 'drizzle-orm';
import type { PgTable } from 'drizzle-orm/pg-core';
import { db } from '../db';
import { ValidationError } from '../errors';
import { serviceStatus } from '../../env';
import { getObject } from '../storage';
import { listAuditEvents, recordAuditEvent, type AuditEventSummary } from './audit';
import {
  cancelExportJobAsAdmin,
  retryExportJobAsAdmin,
  type AdminExportJobSummary,
  type ExportJobSummary,
} from './exports';
import { listAdminPlatformTemplates } from './platform-templates';

export type AdminOverview = {
  users: number;
  workspaces: number;
  projects: number;
  assets: number;
  privateTemplates: number;
  publishedPlatformTemplates: number;
  exports: Record<'queued' | 'processing' | 'completed' | 'failed' | 'cancelled', number>;
  recentAudit: AuditEventSummary[];
  services: ReturnType<typeof serviceStatus>;
};

async function countRows(table: PgTable) {
  const database = await db();
  const rows = await database.select({ value: count() }).from(table);
  return Number(rows[0]?.value ?? 0);
}

export async function getAdminOverview(): Promise<AdminOverview> {
  const database = await db();
  const [
    workspaceCount,
    projectCount,
    assetCount,
    privateTemplates,
    templateRows,
    exportRows,
    recentAudit,
  ] = await Promise.all([
    countRows(workspaces),
    countRows(projects),
    (async () => {
      const rows = await database
        .select({ value: count() })
        .from(assets)
        .where(isNull(assets.deletedAt));
      return Number(rows[0]?.value ?? 0);
    })(),
    countRows(templates),
    listAdminPlatformTemplates(),
    database
      .select({ status: exportJobs.status, value: count() })
      .from(exportJobs)
      .groupBy(exportJobs.status),
    listAuditEvents(8),
  ]);
  const exports: AdminOverview['exports'] = {
    queued: 0,
    processing: 0,
    completed: 0,
    failed: 0,
    cancelled: 0,
  };
  for (const row of exportRows) exports[row.status] = Number(row.value);
  return {
    users: await countRows(users),
    workspaces: workspaceCount,
    projects: projectCount,
    assets: assetCount,
    privateTemplates,
    publishedPlatformTemplates: templateRows.filter((template) => template.status === 'published')
      .length,
    exports,
    recentAudit,
    services: serviceStatus(),
  };
}

export type AdminWorkspaceSummary = {
  id: string;
  name: string;
  ownerName: string;
  ownerEmail: string;
  memberCount: number;
  projectCount: number;
  assetCount: number;
  createdAt: Date;
};

export async function listAdminWorkspaces(): Promise<AdminWorkspaceSummary[]> {
  const database = await db();
  const rows = await database
    .select({
      id: workspaces.id,
      name: workspaces.name,
      ownerName: users.name,
      ownerEmail: users.email,
      createdAt: workspaces.createdAt,
    })
    .from(workspaces)
    .innerJoin(users, eq(workspaces.ownerId, users.id))
    .orderBy(desc(workspaces.createdAt));
  const members = await database
    .select({ workspaceId: workspaceMembers.workspaceId })
    .from(workspaceMembers);
  const projectCounts = await database
    .select({ workspaceId: projects.workspaceId, value: count() })
    .from(projects)
    .groupBy(projects.workspaceId);
  const assetCounts = await database
    .select({ workspaceId: assets.workspaceId, value: count() })
    .from(assets)
    .where(isNull(assets.deletedAt))
    .groupBy(assets.workspaceId);
  const memberMap = new Map<string, number>();
  for (const member of members) {
    memberMap.set(member.workspaceId, (memberMap.get(member.workspaceId) ?? 0) + 1);
  }
  const projectMap = new Map(projectCounts.map((row) => [row.workspaceId, Number(row.value)]));
  const assetMap = new Map(assetCounts.map((row) => [row.workspaceId, Number(row.value)]));
  return rows.map((row) => ({
    ...row,
    memberCount: memberMap.get(row.id) ?? 0,
    projectCount: projectMap.get(row.id) ?? 0,
    assetCount: assetMap.get(row.id) ?? 0,
  }));
}

export type AdminAssetSummary = {
  id: string;
  workspaceId: string;
  workspaceName: string;
  projectId: string | null;
  originalName: string;
  mimeType: string;
  byteSize: number;
  width: number;
  height: number;
  tags: string[];
  deletedAt: Date | null;
  createdAt: Date;
};

export async function listAdminAssets(limit = 50): Promise<AdminAssetSummary[]> {
  const database = await db();
  const rows = await database
    .select({
      id: assets.id,
      workspaceId: assets.workspaceId,
      workspaceName: workspaces.name,
      projectId: assets.projectId,
      originalName: assets.originalName,
      mimeType: assets.mimeType,
      byteSize: assets.byteSize,
      width: assets.width,
      height: assets.height,
      tags: assets.tags,
      deletedAt: assets.deletedAt,
      createdAt: assets.createdAt,
    })
    .from(assets)
    .innerJoin(workspaces, eq(workspaces.id, assets.workspaceId))
    .orderBy(desc(assets.createdAt))
    .limit(Math.min(Math.max(limit, 1), 200));
  return rows;
}

export async function readAdminAsset(input: {
  actorId: string;
  actorEmail: string;
  assetId: string;
  reason: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}): Promise<{ bytes: Buffer; mimeType: string; originalName: string }> {
  const reason = input.reason.trim();
  if (reason.length < 10) {
    throw new ValidationError('Describe why this private capture must be opened (10+ characters).');
  }
  const database = await db();
  const rows = await database.select().from(assets).where(eq(assets.id, input.assetId)).limit(1);
  const asset = rows[0];
  if (!asset) throw new ValidationError('Asset not found.');
  const bytes = await getObject(asset.storageKey);
  await recordAuditEvent({
    actor: { id: input.actorId, email: input.actorEmail },
    workspaceId: asset.workspaceId,
    action: 'asset.private_access',
    entityType: 'asset',
    entityId: asset.id,
    summary: `Administrator opened private capture ${asset.originalName}.`,
    metadata: {
      reason,
      projectId: asset.projectId,
      mimeType: asset.mimeType,
      byteSize: asset.byteSize,
    },
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
  });
  return { bytes, mimeType: asset.mimeType, originalName: asset.originalName };
}

export type ContentBlock = {
  key: string;
  title: string;
  body: string;
  updatedAt: Date | null;
};

export async function listContentBlocks(): Promise<ContentBlock[]> {
  const database = await db();
  const rows = await database.select().from(contentBlocks).orderBy(contentBlocks.key);
  return rows.map((row) => ({
    key: row.key,
    title: row.title,
    body: row.body,
    updatedAt: row.updatedAt,
  }));
}

export async function getContentBlock(key: string): Promise<ContentBlock | null> {
  const database = await db();
  const rows = await database
    .select()
    .from(contentBlocks)
    .where(eq(contentBlocks.key, key))
    .limit(1);
  const row = rows[0];
  return row ? { key: row.key, title: row.title, body: row.body, updatedAt: row.updatedAt } : null;
}

export async function upsertContentBlock(input: {
  actorId: string;
  actorEmail: string;
  key: string;
  title: string;
  body: string;
}): Promise<ContentBlock> {
  const key = input.key.trim();
  const title = input.title.trim();
  if (!/^[a-z0-9][a-z0-9._-]{2,80}$/.test(key)) {
    throw new ValidationError(
      'Use a lowercase key with letters, numbers, dots, dashes or underscores (3–80 chars).',
    );
  }
  if (!title) throw new ValidationError('Give the content block a title.');
  const database = await db();
  const rows = await database
    .insert(contentBlocks)
    .values({ key, title, body: input.body, updatedBy: input.actorId })
    .onConflictDoUpdate({
      target: contentBlocks.key,
      set: { title, body: input.body, updatedBy: input.actorId, updatedAt: new Date() },
    })
    .returning();
  await recordAuditEvent({
    actor: { id: input.actorId, email: input.actorEmail },
    action: 'content_block.updated',
    entityType: 'content_block',
    entityId: key,
    summary: `Updated public content block "${title}".`,
    metadata: { key },
  });
  const row = rows[0]!;
  return { key: row.key, title: row.title, body: row.body, updatedAt: row.updatedAt };
}

export type AdminDiagnostics = {
  services: ReturnType<typeof serviceStatus>;
  counts: {
    users: number;
    workspaces: number;
    projects: number;
    releases: number;
    revisions: number;
    assets: number;
    exportJobs: number;
  };
  exportStatus: Record<string, number>;
  recentAudit: AuditEventSummary[];
};

export async function getAdminDiagnostics(): Promise<AdminDiagnostics> {
  const database = await db();
  const [exportRows, recentAudit] = await Promise.all([
    database
      .select({ status: exportJobs.status, value: count() })
      .from(exportJobs)
      .groupBy(exportJobs.status),
    listAuditEvents(10),
  ]);
  const exportStatus: Record<string, number> = {};
  for (const row of exportRows) exportStatus[row.status] = Number(row.value);
  return {
    services: serviceStatus(),
    counts: {
      users: await countRows(users),
      workspaces: await countRows(workspaces),
      projects: await countRows(projects),
      releases: await countRows(releases),
      revisions: await countRows(designRevisions),
      assets: await countRows(assets),
      exportJobs: await countRows(exportJobs),
    },
    exportStatus,
    recentAudit,
  };
}

export async function adminCancelExport(input: {
  actorId: string;
  actorEmail: string;
  jobId: string;
}): Promise<ExportJobSummary> {
  const job = await cancelExportJobAsAdmin(input.jobId);
  await recordAuditEvent({
    actor: { id: input.actorId, email: input.actorEmail },
    action: 'export.cancelled_by_admin',
    entityType: 'export_job',
    entityId: input.jobId,
    summary: `Administrator cancelled export ${input.jobId}.`,
    metadata: { status: job.status },
  });
  return job;
}

export async function adminRetryExport(input: {
  actorId: string;
  actorEmail: string;
  jobId: string;
}) {
  const job = await retryExportJobAsAdmin(input.jobId);
  await recordAuditEvent({
    actor: { id: input.actorId, email: input.actorEmail },
    action: 'export.retried_by_admin',
    entityType: 'export_job',
    entityId: input.jobId,
    summary: `Administrator retried export ${input.jobId}.`,
    metadata: { status: job.status },
  });
  return job;
}

export type { AdminExportJobSummary };
