import 'server-only';
import {
  compareDocuments,
  createCheckpointSchema,
  createReleaseSchema,
  duplicateReleaseSchema,
  restoreRevisionSchema,
  updateReleaseSchema,
  type CreateCheckpointInput,
  type CreateReleaseInput,
  type DuplicateReleaseInput,
  type RevisionComparison,
  type UpdateReleaseInput,
} from '@appora/release-core';
import { createId, type DesignDocument } from '@appora/design-document';
import { designRevisions, exportJobs, releaseCheckpoints, releases } from '@appora/database';
import { and, count, desc, eq, max } from 'drizzle-orm';
import { db } from '../db';
import { AuthorizationError, ConflictError, ValidationError } from '../errors';
import { requireProjectAccess, requireReleaseAccess } from './projects';
import { requireWorkspaceMembership } from './users';

export type ReleaseSummary = {
  id: string;
  projectId: string;
  name: string;
  version: string;
  notes: string;
  status: 'active' | 'archived';
  isInitial: boolean;
  duplicatedFromId: string | null;
  createdAt: Date;
  updatedAt: Date;
  archivedAt: Date | null;
  latestRevision: number | null;
  revisionCount: number;
  checkpointCount: number;
  exportCount: number;
};

function toSummary(
  row: typeof releases.$inferSelect,
  stats: {
    latestRevision: number | null;
    revisionCount: number;
    checkpointCount: number;
    exportCount: number;
  },
): ReleaseSummary {
  return {
    id: row.id,
    projectId: row.projectId,
    name: row.name,
    version: row.version,
    notes: row.notes,
    status: row.status,
    isInitial: row.isInitial,
    duplicatedFromId: row.duplicatedFromId ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    archivedAt: row.archivedAt ?? null,
    ...stats,
  };
}

async function statsFor(releaseId: string) {
  const database = await db();
  const [revisionRows, checkpointRows, exportRows] = await Promise.all([
    database
      .select({ latest: max(designRevisions.revision), total: count(designRevisions.id) })
      .from(designRevisions)
      .where(eq(designRevisions.releaseId, releaseId)),
    database
      .select({ total: count(releaseCheckpoints.id) })
      .from(releaseCheckpoints)
      .where(eq(releaseCheckpoints.releaseId, releaseId)),
    database
      .select({ total: count(exportJobs.id) })
      .from(exportJobs)
      .where(eq(exportJobs.releaseId, releaseId)),
  ]);
  return {
    latestRevision: revisionRows[0]?.latest ?? null,
    revisionCount: Number(revisionRows[0]?.total ?? 0),
    checkpointCount: Number(checkpointRows[0]?.total ?? 0),
    exportCount: Number(exportRows[0]?.total ?? 0),
  };
}

export async function listReleases(
  userId: string,
  projectId: string,
  options: { includeArchived?: boolean } = {},
): Promise<ReleaseSummary[]> {
  const project = await requireProjectAccess(userId, projectId);
  const database = await db();
  const rows = await database
    .select()
    .from(releases)
    .where(eq(releases.projectId, project.id))
    .orderBy(desc(releases.createdAt));
  const filtered = options.includeArchived
    ? rows
    : rows.filter((row) => row.status === 'active' || row.isInitial);
  return Promise.all(filtered.map(async (row) => toSummary(row, await statsFor(row.id))));
}

export async function getReleaseSummary(
  userId: string,
  releaseId: string,
): Promise<ReleaseSummary> {
  await requireReleaseAccess(userId, releaseId);
  const database = await db();
  const rows = await database.select().from(releases).where(eq(releases.id, releaseId)).limit(1);
  const row = rows[0];
  if (!row) throw new AuthorizationError('Release not found.');
  return toSummary(row, await statsFor(row.id));
}

async function latestRevisionRow(releaseId: string) {
  const database = await db();
  const rows = await database
    .select()
    .from(designRevisions)
    .where(eq(designRevisions.releaseId, releaseId))
    .orderBy(desc(designRevisions.revision))
    .limit(1);
  return rows[0] ?? null;
}

function cloneDocumentForRelease(document: DesignDocument, revision: number): DesignDocument {
  return {
    ...structuredClone(document),
    id: createId('doc'),
    revision,
    metadata: { ...document.metadata, updatedAt: new Date().toISOString() },
  };
}

async function sourceRevision(input: {
  userId: string;
  projectId: string;
  sourceReleaseId?: string;
  sourceRevision?: number;
}) {
  const database = await db();
  if (input.sourceReleaseId) {
    const source = await requireReleaseAccess(input.userId, input.sourceReleaseId);
    if (source.projectId !== input.projectId) {
      throw new ValidationError('The source release belongs to a different project.');
    }
    if (input.sourceRevision !== undefined) {
      const rows = await database
        .select()
        .from(designRevisions)
        .where(
          and(
            eq(designRevisions.releaseId, input.sourceReleaseId),
            eq(designRevisions.revision, input.sourceRevision),
          ),
        )
        .limit(1);
      return { row: rows[0] ?? null, sourceReleaseId: input.sourceReleaseId };
    }
    return {
      row: await latestRevisionRow(input.sourceReleaseId),
      sourceReleaseId: input.sourceReleaseId,
    };
  }

  const rows = await database
    .select()
    .from(releases)
    .where(eq(releases.projectId, input.projectId))
    .orderBy(desc(releases.createdAt))
    .limit(1);
  const latestRelease = rows[0];
  if (!latestRelease) return { row: null, sourceReleaseId: undefined };
  return { row: await latestRevisionRow(latestRelease.id), sourceReleaseId: latestRelease.id };
}

export async function createRelease(
  userId: string,
  projectId: string,
  raw: unknown,
): Promise<ReleaseSummary> {
  const project = await requireProjectAccess(userId, projectId);
  await requireWorkspaceMembership(userId, project.workspaceId, ['owner', 'admin', 'editor']);
  const parsed = createReleaseSchema.safeParse(raw);
  if (!parsed.success)
    throw new ValidationError('Check the release details.', parsed.error.flatten());
  const input: CreateReleaseInput = parsed.data;
  const source = await sourceRevision({ userId, projectId, ...input });
  if (!source.row)
    throw new ValidationError('This project has no saved revision to base a release on.');

  const database = await db();
  const releaseId = createId('rel');
  const document = cloneDocumentForRelease(source.row.document, 0);
  try {
    await database.transaction(async (tx) => {
      await tx.insert(releases).values({
        id: releaseId,
        projectId,
        name: input.name,
        version: input.version,
        notes: input.notes ?? '',
        status: 'active',
        duplicatedFromId: source.sourceReleaseId ?? null,
        createdBy: userId,
      });
      await tx.insert(designRevisions).values({
        id: createId('rev'),
        releaseId,
        revision: 0,
        document,
        createdBy: userId,
        note:
          source.row?.revision !== undefined
            ? `Created from revision ${source.row.revision} of the source release`
            : 'Initial release revision',
      });
    });
  } catch (error) {
    if (
      String(error).includes('releases_project_version_unique') ||
      String(error).includes('duplicate key')
    ) {
      throw new ConflictError('That release version already exists in this project.');
    }
    throw error;
  }
  return getReleaseSummary(userId, releaseId);
}

export async function duplicateRelease(
  userId: string,
  releaseId: string,
  raw: unknown,
): Promise<ReleaseSummary> {
  const release = await requireReleaseAccess(userId, releaseId);
  await requireWorkspaceMembership(userId, release.workspaceId, ['owner', 'admin', 'editor']);
  const parsed = duplicateReleaseSchema.safeParse(raw);
  if (!parsed.success)
    throw new ValidationError('Check the release details.', parsed.error.flatten());
  const input: DuplicateReleaseInput = parsed.data;
  const source = await latestRevisionRow(releaseId);
  if (!source) throw new ValidationError('This release has no saved revision to duplicate.');

  const database = await db();
  const newReleaseId = createId('rel');
  try {
    await database.transaction(async (tx) => {
      await tx.insert(releases).values({
        id: newReleaseId,
        projectId: release.projectId,
        name: input.name ?? `${release.releaseName} ${input.version}`,
        version: input.version,
        notes: input.notes ?? release.notes,
        status: 'active',
        duplicatedFromId: releaseId,
        createdBy: userId,
      });
      await tx.insert(designRevisions).values({
        id: createId('rev'),
        releaseId: newReleaseId,
        revision: 0,
        document: cloneDocumentForRelease(source.document, 0),
        createdBy: userId,
        note: `Duplicated from ${release.releaseName} revision ${source.revision}`,
      });
    });
  } catch (error) {
    if (
      String(error).includes('releases_project_version_unique') ||
      String(error).includes('duplicate key')
    ) {
      throw new ConflictError('That release version already exists in this project.');
    }
    throw error;
  }
  return getReleaseSummary(userId, newReleaseId);
}

export async function updateRelease(
  userId: string,
  releaseId: string,
  raw: unknown,
): Promise<ReleaseSummary> {
  const release = await requireReleaseAccess(userId, releaseId);
  await requireWorkspaceMembership(userId, release.workspaceId, ['owner', 'admin', 'editor']);
  const parsed = updateReleaseSchema.safeParse(raw);
  if (!parsed.success)
    throw new ValidationError('Check the release details.', parsed.error.flatten());
  const input: UpdateReleaseInput = parsed.data;
  const database = await db();
  const updated = await database
    .update(releases)
    .set({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
      ...(input.status !== undefined
        ? {
            status: input.status,
            archivedAt: input.status === 'archived' ? new Date() : null,
          }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(releases.id, releaseId))
    .returning();
  const row = updated[0];
  if (!row) throw new AuthorizationError('Release not found.');
  return toSummary(row, await statsFor(releaseId));
}

export type RevisionTimelineEntry = {
  id: string;
  revision: number;
  note: string | null;
  createdAt: Date;
  createdBy: string;
  document: DesignDocument;
  checkpoints: { id: string; name: string; notes: string | null; createdAt: Date }[];
};

export async function getReleaseTimeline(userId: string, releaseId: string) {
  await requireReleaseAccess(userId, releaseId);
  const database = await db();
  const [revisionRows, checkpointRows, summaryRows] = await Promise.all([
    database
      .select()
      .from(designRevisions)
      .where(eq(designRevisions.releaseId, releaseId))
      .orderBy(desc(designRevisions.revision))
      .limit(200),
    database
      .select()
      .from(releaseCheckpoints)
      .where(eq(releaseCheckpoints.releaseId, releaseId))
      .orderBy(desc(releaseCheckpoints.createdAt)),
    database.select().from(releases).where(eq(releases.id, releaseId)).limit(1),
  ]);
  const checkpointByRevision = new Map<string, RevisionTimelineEntry['checkpoints']>();
  for (const checkpoint of checkpointRows) {
    const list = checkpointByRevision.get(checkpoint.revisionId) ?? [];
    list.push({
      id: checkpoint.id,
      name: checkpoint.name,
      notes: checkpoint.notes,
      createdAt: checkpoint.createdAt,
    });
    checkpointByRevision.set(checkpoint.revisionId, list);
  }
  const revisions: RevisionTimelineEntry[] = revisionRows.map((row) => ({
    id: row.id,
    revision: row.revision,
    note: row.note,
    createdAt: row.createdAt,
    createdBy: row.createdBy,
    document: row.document,
    checkpoints: checkpointByRevision.get(row.id) ?? [],
  }));
  return {
    release: summaryRows[0] ? toSummary(summaryRows[0], await statsFor(releaseId)) : null,
    revisions,
    checkpoints: checkpointRows,
  };
}

export async function createCheckpoint(userId: string, releaseId: string, raw: unknown) {
  const release = await requireReleaseAccess(userId, releaseId);
  await requireWorkspaceMembership(userId, release.workspaceId, ['owner', 'admin', 'editor']);
  const parsed = createCheckpointSchema.safeParse(raw);
  if (!parsed.success)
    throw new ValidationError('Check the checkpoint details.', parsed.error.flatten());
  const input: CreateCheckpointInput = parsed.data;
  const database = await db();
  let revision;
  if (input.revision !== undefined) {
    const rows = await database
      .select()
      .from(designRevisions)
      .where(
        and(eq(designRevisions.releaseId, releaseId), eq(designRevisions.revision, input.revision)),
      )
      .limit(1);
    revision = rows[0];
  } else {
    revision = await latestRevisionRow(releaseId);
  }
  if (!revision) throw new ValidationError('That revision does not exist.');
  try {
    const rows = await database
      .insert(releaseCheckpoints)
      .values({
        id: createId('chk'),
        releaseId,
        revisionId: revision.id,
        name: input.name,
        notes: input.notes ?? null,
        createdBy: userId,
      })
      .returning();
    return rows[0]!;
  } catch (error) {
    if (
      String(error).includes('release_checkpoints_release_name_unique') ||
      String(error).includes('duplicate key')
    ) {
      throw new ConflictError('A checkpoint with that name already exists in this release.');
    }
    throw error;
  }
}

export async function deleteCheckpoint(userId: string, releaseId: string, checkpointId: string) {
  const release = await requireReleaseAccess(userId, releaseId);
  await requireWorkspaceMembership(userId, release.workspaceId, ['owner', 'admin', 'editor']);
  const database = await db();
  await database
    .delete(releaseCheckpoints)
    .where(
      and(eq(releaseCheckpoints.id, checkpointId), eq(releaseCheckpoints.releaseId, releaseId)),
    );
}

export async function restoreRevisionAsNew(
  userId: string,
  releaseId: string,
  raw: unknown,
): Promise<{ revision: number; restoredFrom: number }> {
  const release = await requireReleaseAccess(userId, releaseId);
  await requireWorkspaceMembership(userId, release.workspaceId, ['owner', 'admin', 'editor']);
  const parsed = restoreRevisionSchema.safeParse(raw);
  if (!parsed.success)
    throw new ValidationError('Check the restore request.', parsed.error.flatten());
  const database = await db();
  const rows = await database
    .select()
    .from(designRevisions)
    .where(
      and(
        eq(designRevisions.releaseId, releaseId),
        eq(designRevisions.revision, parsed.data.revision),
      ),
    )
    .limit(1);
  const source = rows[0];
  if (!source) throw new ValidationError('That revision does not exist.');
  const latest = await latestRevisionRow(releaseId);
  const nextRevision = (latest?.revision ?? -1) + 1;
  const document = cloneDocumentForRelease(source.document, nextRevision);
  await database.transaction(async (tx) => {
    await tx.insert(designRevisions).values({
      id: createId('rev'),
      releaseId,
      revision: nextRevision,
      document,
      createdBy: userId,
      note: parsed.data.note ?? `Restored from revision ${source.revision}`,
    });
  });
  return { revision: nextRevision, restoredFrom: source.revision };
}

export async function compareReleaseRevisions(
  userId: string,
  releaseId: string,
  fromRevision: number,
  toRevision: number,
): Promise<{
  from: { revision: number; createdAt: Date; note: string | null };
  to: { revision: number; createdAt: Date; note: string | null };
  comparison: RevisionComparison;
}> {
  await requireReleaseAccess(userId, releaseId);
  const database = await db();
  const rows = await database
    .select()
    .from(designRevisions)
    .where(eq(designRevisions.releaseId, releaseId));
  const from = rows.find((row) => row.revision === fromRevision);
  const to = rows.find((row) => row.revision === toRevision);
  if (!from || !to) throw new ValidationError('Both revisions must belong to this release.');
  return {
    from: { revision: from.revision, createdAt: from.createdAt, note: from.note },
    to: { revision: to.revision, createdAt: to.createdAt, note: to.note },
    comparison: compareDocuments(from.document, to.document),
  };
}
