import 'server-only';
import type { AppPlatform } from '@appora/contracts';
import { createAppSchema, updateAppSchema } from '@appora/contracts';
import { createId } from '@appora/design-document';
import { apps, designRevisions, projects, releases, workspaceMembers } from '@appora/database';
import { and, desc, eq } from 'drizzle-orm';
import type { z } from 'zod';
import { db } from '../db';
import { AuthorizationError, ConflictError, ValidationError } from '../errors';
import { requireWorkspaceMembership } from './users';

export type AppSummary = {
  id: string;
  workspaceId: string;
  name: string;
  category: string | null;
  platform: AppPlatform;
  createdAt: Date;
  updatedAt: Date;
};

type CreateAppInput = z.infer<typeof createAppSchema>;
type UpdateAppInput = z.infer<typeof updateAppSchema>;

export async function listApps(userId: string, workspaceId: string): Promise<AppSummary[]> {
  await requireWorkspaceMembership(userId, workspaceId);
  const database = await db();
  const rows = await database
    .select({
      id: apps.id,
      workspaceId: apps.workspaceId,
      name: apps.name,
      category: apps.category,
      platform: apps.platform,
      createdAt: apps.createdAt,
      updatedAt: apps.updatedAt,
    })
    .from(apps)
    .where(eq(apps.workspaceId, workspaceId))
    .orderBy(apps.updatedAt);
  return rows;
}

export async function requireAppAccess(userId: string, appId: string): Promise<AppSummary> {
  const database = await db();
  const rows = await database
    .select({
      id: apps.id,
      workspaceId: apps.workspaceId,
      name: apps.name,
      category: apps.category,
      platform: apps.platform,
      createdAt: apps.createdAt,
      updatedAt: apps.updatedAt,
      role: workspaceMembers.role,
    })
    .from(apps)
    .innerJoin(workspaceMembers, eq(workspaceMembers.workspaceId, apps.workspaceId))
    .where(and(eq(apps.id, appId), eq(workspaceMembers.userId, userId)))
    .limit(1);
  const row = rows[0];
  if (!row) throw new AuthorizationError('App not found.');
  return row;
}

export async function createApp(
  userId: string,
  workspaceId: string,
  input: CreateAppInput,
): Promise<AppSummary> {
  await requireWorkspaceMembership(userId, workspaceId, ['owner', 'admin', 'editor']);
  const parsed = createAppSchema.safeParse(input);
  if (!parsed.success) throw new ValidationError('Check the app details.', parsed.error.flatten());
  const database = await db();
  const id = createId('app');
  try {
    const rows = await database
      .insert(apps)
      .values({
        id,
        workspaceId,
        name: parsed.data.name,
        category: parsed.data.category ?? null,
        platform: parsed.data.platform,
        createdBy: userId,
      })
      .returning();
    const row = rows[0];
    if (!row) throw new Error('App insert returned no row.');
    return row;
  } catch (error) {
    if (String(error).includes('apps_workspace_name_unique') || String(error).includes('duplicate key')) {
      throw new ConflictError('An app with this name already exists in the workspace.');
    }
    throw error;
  }
}

export async function updateApp(
  userId: string,
  appId: string,
  input: UpdateAppInput,
): Promise<AppSummary> {
  const current = await requireAppAccess(userId, appId);
  await requireWorkspaceMembership(userId, current.workspaceId, ['owner', 'admin', 'editor']);
  const parsed = updateAppSchema.safeParse(input);
  if (!parsed.success) throw new ValidationError('Check the app details.', parsed.error.flatten());
  const database = await db();
  try {
    const rows = await database
      .update(apps)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(apps.id, appId))
      .returning();
    const row = rows[0];
    if (!row) throw new AuthorizationError('App not found.');
    return row;
  } catch (error) {
    if (String(error).includes('apps_workspace_name_unique') || String(error).includes('duplicate key')) {
      throw new ConflictError('An app with this name already exists in the workspace.');
    }
    throw error;
  }
}

export async function deleteApp(userId: string, appId: string): Promise<void> {
  const current = await requireAppAccess(userId, appId);
  await requireWorkspaceMembership(userId, current.workspaceId, ['owner', 'admin']);
  const database = await db();
  await database.delete(apps).where(eq(apps.id, appId));
}

export async function duplicateApp(
  userId: string,
  appId: string,
): Promise<{ appId: string }> {
  const current = await requireAppAccess(userId, appId);
  await requireWorkspaceMembership(userId, current.workspaceId, ['owner', 'admin', 'editor']);
  const database = await db();
  const existingRows = await database
    .select({ name: apps.name })
    .from(apps)
    .where(eq(apps.workspaceId, current.workspaceId));
  const names = new Set(existingRows.map((row) => row.name));
  let candidate = `${current.name} copy`.slice(0, 80);
  let suffix = 2;
  while (names.has(candidate)) {
    candidate = `${current.name} copy ${suffix}`.slice(0, 80);
    suffix += 1;
  }

  const newAppId = createId('app');
  await database.transaction(async (tx) => {
    await tx.insert(apps).values({
      id: newAppId,
      workspaceId: current.workspaceId,
      name: candidate,
      category: current.category,
      platform: current.platform,
      createdBy: userId,
    });
    const projectRows = await tx
      .select()
      .from(projects)
      .where(eq(projects.appId, appId));
    for (const project of projectRows) {
      const newProjectId = createId('prj');
      const newReleaseId = createId('rel');
      const revisionRows = await tx
        .select()
        .from(designRevisions)
        .innerJoin(releases, eq(designRevisions.releaseId, releases.id))
        .where(eq(releases.projectId, project.id))
        .orderBy(desc(designRevisions.revision))
        .limit(1);
      const revision = revisionRows[0]?.design_revisions;
      await tx.insert(projects).values({
        id: newProjectId,
        workspaceId: current.workspaceId,
        appId: newAppId,
        name: project.name,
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
      if (revision) {
        const document = structuredClone(revision.document);
        document.id = createId('doc');
        document.revision = 0;
        await tx.insert(designRevisions).values({
          id: createId('rev'),
          releaseId: newReleaseId,
          revision: 0,
          document,
          createdBy: userId,
          note: `Duplicated from app ${current.name}`,
        });
      }
    }
  });
  return { appId: newAppId };
}
