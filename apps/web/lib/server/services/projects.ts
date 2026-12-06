import 'server-only';
import { createProjectSchema, updateProjectSchema } from '@appora/contracts';
import {
  remapAssetIds,
  replaceSemanticCapture,
  previewSemanticCaptureReplacement,
  type SemanticCaptureQuery,
} from '@appora/release-core';
import {
  collectAssetIds,
  createId,
  designDocumentSchema,
  type DesignDocument,
} from '@appora/design-document';
import {
  apps,
  assets,
  designRevisions,
  projects,
  releases,
  workspaceMembers,
} from '@appora/database';
import type { z } from 'zod';
import { and, desc, eq, ilike, inArray, isNull, max } from 'drizzle-orm';
import { db } from '../db';
import { AuthorizationError, ConflictError, ValidationError } from '../errors';
import { createStarterCapture, storeUploadedCapture } from './assets';
import { createStarterDocument } from '../starter-document';
import { requireWorkspaceMembership } from './users';

export type ProjectSummary = {
  id: string;
  workspaceId: string;
  appId: string;
  appName: string;
  appPlatform: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
  releaseId: string | null;
  revision: number | null;
};

export type ProjectAccess = {
  id: string;
  workspaceId: string;
  appId: string;
  name: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  role: string;
};

export async function requireProjectAccess(
  userId: string,
  projectId: string,
): Promise<ProjectAccess> {
  const database = await db();
  const rows = await database
    .select({
      id: projects.id,
      workspaceId: projects.workspaceId,
      appId: projects.appId,
      name: projects.name,
      createdBy: projects.createdBy,
      createdAt: projects.createdAt,
      updatedAt: projects.updatedAt,
      role: workspaceMembers.role,
    })
    .from(projects)
    .innerJoin(workspaceMembers, eq(workspaceMembers.workspaceId, projects.workspaceId))
    .where(and(eq(projects.id, projectId), eq(workspaceMembers.userId, userId)))
    .limit(1);
  const project = rows[0];
  if (!project) throw new AuthorizationError('Project not found.');
  return project;
}

export async function listProjects(
  userId: string,
  workspaceId: string,
  query = '',
): Promise<ProjectSummary[]> {
  await requireWorkspaceMembership(userId, workspaceId);
  const database = await db();
  const search = query.trim();
  const rows = await database
    .select({
      id: projects.id,
      workspaceId: projects.workspaceId,
      appId: projects.appId,
      appName: apps.name,
      appPlatform: apps.platform,
      name: projects.name,
      createdAt: projects.createdAt,
      updatedAt: projects.updatedAt,
      releaseId: releases.id,
      revision: max(designRevisions.revision),
    })
    .from(projects)
    .innerJoin(apps, eq(projects.appId, apps.id))
    .leftJoin(releases, eq(releases.projectId, projects.id))
    .leftJoin(designRevisions, eq(designRevisions.releaseId, releases.id))
    .where(
      and(
        eq(projects.workspaceId, workspaceId),
        isNull(projects.archivedAt),
        search ? ilike(projects.name, `%${search}%`) : undefined,
      ),
    )
    .groupBy(projects.id, apps.name, apps.platform, releases.id)
    .orderBy(desc(projects.updatedAt));
  return rows;
}

export async function getProjectDetail(userId: string, projectId: string, releaseId?: string) {
  const project = await requireProjectAccess(userId, projectId);
  const database = await db();
  const appRows = await database.select().from(apps).where(eq(apps.id, project.appId)).limit(1);
  const app = appRows[0];
  if (!app) throw new AuthorizationError('App not found.');
  const releaseRows = await database
    .select()
    .from(releases)
    .where(eq(releases.projectId, projectId))
    .orderBy(releases.createdAt);
  const selectedRelease = releaseId
    ? releaseRows.find((row) => row.id === releaseId)
    : releaseRows[0];
  const release = selectedRelease ?? null;
  const revisionRows = release
    ? await database
        .select()
        .from(designRevisions)
        .where(eq(designRevisions.releaseId, release.id))
        .orderBy(desc(designRevisions.revision))
        .limit(1)
    : [];
  const revision = revisionRows[0] ?? null;
  return { project, app, release, releaseCount: releaseRows.length, revision };
}

export async function createProject(
  userId: string,
  workspaceId: string,
  input: z.infer<typeof createProjectSchema>,
): Promise<{ projectId: string; releaseId: string; document: DesignDocument }> {
  await requireWorkspaceMembership(userId, workspaceId, ['owner', 'admin', 'editor']);
  const parsed = createProjectSchema.safeParse(input);
  if (!parsed.success)
    throw new ValidationError('Check the project details.', parsed.error.flatten());
  const database = await db();
  const appRows = await database
    .select({ id: apps.id, name: apps.name })
    .from(apps)
    .where(and(eq(apps.id, parsed.data.appId), eq(apps.workspaceId, workspaceId)))
    .limit(1);
  const app = appRows[0];
  if (!app) throw new AuthorizationError('App not found in this workspace.');

  const starter = await createStarterCapture({ userId, workspaceId });
  const projectId = createId('prj');
  const releaseId = createId('rel');
  const document = createStarterDocument({
    name: parsed.data.name,
    captureAssetId: starter.id,
    documentId: createId('doc'),
  });
  try {
    await database.transaction(async (tx) => {
      await tx.insert(projects).values({
        id: projectId,
        workspaceId,
        appId: app.id,
        name: parsed.data.name,
        createdBy: userId,
      });
      await tx.insert(releases).values({
        id: releaseId,
        projectId,
        name: 'Initial release',
        version: '1.0',
        isInitial: true,
        createdBy: userId,
      });
      await tx.insert(designRevisions).values({
        id: createId('rev'),
        releaseId,
        revision: 0,
        document,
        createdBy: userId,
        note: 'Initial starter layout',
      });
      await tx.update(assets).set({ projectId }).where(eq(assets.id, starter.id));
    });
  } catch (error) {
    await database
      .delete(projects)
      .where(eq(projects.id, projectId))
      .catch(() => undefined);
    throw error;
  }

  return { projectId, releaseId, document };
}

export async function renameProject(
  userId: string,
  projectId: string,
  name: string,
): Promise<void> {
  const project = await requireProjectAccess(userId, projectId);
  await requireWorkspaceMembership(userId, project.workspaceId, ['owner', 'admin', 'editor']);
  const parsed = updateProjectSchema.safeParse({ name });
  if (!parsed.success) throw new ValidationError('Enter a project name.', parsed.error.flatten());
  const database = await db();
  await database
    .update(projects)
    .set({ name: parsed.data.name, updatedAt: new Date() })
    .where(eq(projects.id, projectId));
}

export async function duplicateProject(
  userId: string,
  projectId: string,
): Promise<{ projectId: string }> {
  const detail = await getProjectDetail(userId, projectId);
  await requireWorkspaceMembership(userId, detail.project.workspaceId, [
    'owner',
    'admin',
    'editor',
  ]);
  if (!detail.release || !detail.revision) {
    throw new ValidationError('This project has no saved design to duplicate.');
  }
  const database = await db();
  const newProjectId = createId('prj');
  const newReleaseId = createId('rel');
  const clone = structuredClone(detail.revision.document);
  clone.id = createId('doc');
  clone.revision = 0;
  clone.name = `${detail.project.name} copy`;
  const name = `${detail.project.name} copy`.slice(0, 120);

  await database.transaction(async (tx) => {
    await tx.insert(projects).values({
      id: newProjectId,
      workspaceId: detail.project.workspaceId,
      appId: detail.project.appId,
      name,
      createdBy: userId,
    });
    await tx.insert(releases).values({
      id: newReleaseId,
      projectId: newProjectId,
      name: 'Initial release',
      version: '1.0',
      isInitial: true,
      createdBy: userId,
    });
    await tx.insert(designRevisions).values({
      id: createId('rev'),
      releaseId: newReleaseId,
      revision: 0,
      document: clone,
      createdBy: userId,
      note: `Duplicated from ${detail.project.name}`,
    });
  });

  return { projectId: newProjectId };
}

export async function deleteProject(userId: string, projectId: string): Promise<void> {
  const project = await requireProjectAccess(userId, projectId);
  await requireWorkspaceMembership(userId, project.workspaceId, ['owner', 'admin', 'editor']);
  const database = await db();
  await database.delete(projects).where(eq(projects.id, projectId));
}

export async function requireReleaseAccess(userId: string, releaseId: string) {
  const database = await db();
  const rows = await database
    .select({
      id: releases.id,
      projectId: releases.projectId,
      workspaceId: projects.workspaceId,
      role: workspaceMembers.role,
      projectName: projects.name,
      releaseName: releases.name,
      version: releases.version,
      notes: releases.notes,
      status: releases.status,
      archivedAt: releases.archivedAt,
    })
    .from(releases)
    .innerJoin(projects, eq(releases.projectId, projects.id))
    .innerJoin(workspaceMembers, eq(workspaceMembers.workspaceId, projects.workspaceId))
    .where(and(eq(releases.id, releaseId), eq(workspaceMembers.userId, userId)))
    .limit(1);
  const release = rows[0];
  if (!release) throw new AuthorizationError('Release not found.');
  return release;
}

export async function getReleaseDocument(userId: string, releaseId: string) {
  const release = await requireReleaseAccess(userId, releaseId);
  const database = await db();
  const rows = await database
    .select()
    .from(designRevisions)
    .where(eq(designRevisions.releaseId, releaseId))
    .orderBy(desc(designRevisions.revision))
    .limit(1);
  const revision = rows[0];
  if (!revision) throw new AuthorizationError('Release has no saved document.');
  return {
    document: revision.document,
    revision: revision.revision,
    updatedAt: revision.createdAt,
    release,
  };
}

export async function saveReleaseDocument(input: {
  userId: string;
  releaseId: string;
  baseRevision: number;
  document: DesignDocument;
}): Promise<{ revision: number; updatedAt: Date }> {
  const release = await requireReleaseAccess(input.userId, input.releaseId);
  await requireWorkspaceMembership(input.userId, release.workspaceId, ['owner', 'admin', 'editor']);
  if (release.status === 'archived') {
    throw new ConflictError(
      'This release is archived and read-only. Duplicate it to continue editing.',
    );
  }
  const database = await db();

  const assetIds = collectAssetIds(input.document);
  if (assetIds.length > 0) {
    const owned = await database
      .select({ id: assets.id })
      .from(assets)
      .where(
        and(
          eq(assets.workspaceId, release.workspaceId),
          isNull(assets.deletedAt),
          inArray(assets.id, assetIds),
        ),
      );
    const ownedIds = new Set(owned.map((row) => row.id));
    const missing = assetIds.filter((id) => !ownedIds.has(id));
    if (missing.length > 0) {
      throw new ValidationError(
        'The design references assets outside this workspace or deleted assets.',
        { missingAssetIds: missing },
      );
    }
  }

  const latestRows = await database
    .select({ revision: max(designRevisions.revision) })
    .from(designRevisions)
    .where(eq(designRevisions.releaseId, input.releaseId));
  const latest = latestRows[0]?.revision ?? -1;
  if (latest !== input.baseRevision) {
    throw new ConflictError(
      'This project was saved from another session. Reload the latest revision.',
      {
        latestRevision: latest,
        baseRevision: input.baseRevision,
      },
    );
  }

  const nextRevision = input.baseRevision + 1;
  const document: DesignDocument = {
    ...structuredClone(input.document),
    revision: nextRevision,
    metadata: {
      ...input.document.metadata,
      updatedAt: new Date().toISOString(),
    },
  };

  try {
    const rows = await database
      .insert(designRevisions)
      .values({
        id: createId('rev'),
        releaseId: input.releaseId,
        revision: nextRevision,
        document,
        createdBy: input.userId,
        note: 'Autosave',
      })
      .returning({ createdAt: designRevisions.createdAt });
    const row = rows[0];
    if (!row) throw new Error('Revision insert returned no row.');
    await database
      .update(projects)
      .set({ updatedAt: new Date() })
      .where(eq(projects.id, release.projectId));
    return { revision: nextRevision, updatedAt: row.createdAt };
  } catch (error) {
    if (
      String(error).includes('design_revisions_release_revision_unique') ||
      String(error).includes('duplicate key')
    ) {
      const refreshed = await database
        .select({ revision: max(designRevisions.revision) })
        .from(designRevisions)
        .where(eq(designRevisions.releaseId, input.releaseId));
      throw new ConflictError(
        'Another session saved this project first. Reload the latest revision.',
        {
          latestRevision: refreshed[0]?.revision ?? null,
        },
      );
    }
    throw error;
  }
}

export async function previewReleaseCaptureReplacement(
  userId: string,
  releaseId: string,
  query: SemanticCaptureQuery,
) {
  const release = await requireReleaseAccess(userId, releaseId);
  const database = await db();
  const rows = await database
    .select()
    .from(designRevisions)
    .where(eq(designRevisions.releaseId, releaseId))
    .orderBy(desc(designRevisions.revision))
    .limit(1);
  const revision = rows[0];
  if (!revision) throw new ValidationError('This release has no saved revision.');
  return {
    release: { id: release.id, status: release.status, version: release.version },
    revision: revision.revision,
    preview: previewSemanticCaptureReplacement(revision.document, query),
  };
}

export async function replaceReleaseCapture(
  userId: string,
  releaseId: string,
  input: SemanticCaptureQuery & {
    assetId: string;
    baseRevision?: number;
  },
) {
  const release = await requireReleaseAccess(userId, releaseId);
  await requireWorkspaceMembership(userId, release.workspaceId, ['owner', 'admin', 'editor']);
  if (release.status === 'archived') {
    throw new ConflictError(
      'This release is archived and read-only. Duplicate it to continue editing.',
    );
  }
  const database = await db();
  const assetRows = await database
    .select({ id: assets.id })
    .from(assets)
    .where(
      and(
        eq(assets.id, input.assetId),
        eq(assets.workspaceId, release.workspaceId),
        isNull(assets.deletedAt),
      ),
    )
    .limit(1);
  if (!assetRows[0]) throw new AuthorizationError('Capture not found in this workspace.');

  const rows = await database
    .select()
    .from(designRevisions)
    .where(eq(designRevisions.releaseId, releaseId))
    .orderBy(desc(designRevisions.revision))
    .limit(1);
  const latest = rows[0];
  if (!latest) throw new ValidationError('This release has no saved revision.');
  if (input.baseRevision !== undefined && input.baseRevision !== latest.revision) {
    throw new ConflictError('The release changed since the impact preview. Reload and try again.', {
      latestRevision: latest.revision,
    });
  }

  const replacement = replaceSemanticCapture(latest.document, input);
  if (replacement.replacedSlots === 0) {
    throw new ValidationError('No capture slot matched that semantic binding.');
  }
  const nextRevision = latest.revision + 1;
  const document: DesignDocument = {
    ...replacement.document,
    revision: nextRevision,
    metadata: { ...replacement.document.metadata, updatedAt: new Date().toISOString() },
  };
  await database.transaction(async (tx) => {
    await tx.insert(designRevisions).values({
      id: createId('rev'),
      releaseId,
      revision: nextRevision,
      document,
      createdBy: userId,
      note: `Replaced ${input.semanticKey ?? 'capture'} with asset ${input.assetId}`,
    });
    await tx
      .update(projects)
      .set({ updatedAt: new Date() })
      .where(eq(projects.id, release.projectId));
  });
  return {
    revision: nextRevision,
    replacedSlots: replacement.replacedSlots,
    replacedLayers: replacement.replacedLayers,
    impact: replacement.impact,
  };
}

export type ImportLocalProjectInput = {
  workspaceId: string;
  appId: string;
  name: string;
  releaseVersion?: string;
  document: unknown;
  assets: { id: string; originalName: string; mimeType: string; base64: string }[];
};

/**
 * Explicit local-to-cloud migration. The caller confirms exactly which
 * captures and document are uploaded; sizes and image bytes are re-validated by
 * the same capture pipeline as a normal upload.
 */
export async function importLocalProject(
  userId: string,
  raw: ImportLocalProjectInput,
): Promise<{ projectId: string; releaseId: string; assetCount: number }> {
  await requireWorkspaceMembership(userId, raw.workspaceId, ['owner', 'admin', 'editor']);
  const documentResult = designDocumentSchema.safeParse(raw.document);
  if (!documentResult.success) {
    throw new ValidationError('The local document is invalid.', documentResult.error.flatten());
  }
  const document: DesignDocument = documentResult.data;
  if (raw.assets.length > 200) throw new ValidationError('Import at most 200 captures at a time.');
  const database = await db();
  const appRows = await database
    .select({ id: apps.id })
    .from(apps)
    .where(and(eq(apps.id, raw.appId), eq(apps.workspaceId, raw.workspaceId)))
    .limit(1);
  if (!appRows[0]) throw new AuthorizationError('App not found in this workspace.');

  const projectId = createId('prj');
  const releaseId = createId('rel');
  const mapping = new Map<string, string>();
  const createdAssetIds: string[] = [];
  const storedAssetIds = new Set<string>();
  try {
    for (const asset of raw.assets) {
      const bytes = Buffer.from(asset.base64, 'base64');
      if (bytes.byteLength === 0) throw new ValidationError('One of the local captures is empty.');
      const stored = await storeUploadedCapture({
        userId,
        workspaceId: raw.workspaceId,
        projectId: null,
        originalName: asset.originalName,
        bytes,
      });
      mapping.set(asset.id, stored.id);
      storedAssetIds.add(stored.id);
      if (!stored.duplicate) createdAssetIds.push(stored.id);
    }
    const remapped = remapAssetIds(document, mapping);
    const missing = collectAssetIds(remapped).filter((id) => !storedAssetIds.has(id));
    if (missing.length > 0) {
      throw new ValidationError('The local document references captures that were not uploaded.', {
        missingAssetIds: missing,
      });
    }
    remapped.id = createId('doc');
    remapped.revision = 0;
    remapped.metadata = { ...remapped.metadata, updatedAt: new Date().toISOString() };
    await database.transaction(async (tx) => {
      await tx.insert(projects).values({
        id: projectId,
        workspaceId: raw.workspaceId,
        appId: raw.appId,
        name: raw.name.trim().slice(0, 120) || 'Imported local project',
        createdBy: userId,
      });
      await tx.insert(releases).values({
        id: releaseId,
        projectId,
        name: 'Imported release',
        version: (raw.releaseVersion ?? '1.0').slice(0, 32),
        isInitial: true,
        notes: 'Imported from a local-only project after explicit confirmation.',
        createdBy: userId,
      });
      await tx.insert(designRevisions).values({
        id: createId('rev'),
        releaseId,
        revision: 0,
        document: remapped,
        createdBy: userId,
        note: 'Imported from local-only browser storage',
      });
      if (createdAssetIds.length > 0) {
        await tx.update(assets).set({ projectId }).where(inArray(assets.id, createdAssetIds));
      }
    });
  } catch (error) {
    await database
      .delete(projects)
      .where(eq(projects.id, projectId))
      .catch(() => undefined);
    throw error;
  }
  return { projectId, releaseId, assetCount: createdAssetIds.length };
}
