'use server';

import { createAppSchema, createProjectSchema } from '@appora/contracts';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/server/session';
import { createApp } from '@/lib/server/services/apps';
import {
  createProject,
  deleteProject,
  duplicateProject,
} from '@/lib/server/services/projects';
import { resolveWorkspace } from '@/lib/server/workspace';

export type DashboardActionState = {
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
} | null;

export async function createAppAction(
  _previous: DashboardActionState,
  formData: FormData,
): Promise<DashboardActionState> {
  const user = await requireUser();
  const workspace = await resolveWorkspace(
    user.id,
    typeof formData.get('workspaceId') === 'string' ? String(formData.get('workspaceId')) : null,
  );
  const parsed = createAppSchema.safeParse({
    name: formData.get('name'),
    category: formData.get('category') || undefined,
    platform: formData.get('platform') || 'universal',
  });
  if (!parsed.success) {
    return {
      error: 'Check the app details.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }
  try {
    const app = await createApp(user.id, workspace.id, parsed.data);
    revalidatePath('/dashboard');
    revalidatePath('/dashboard/apps');
    redirect(`/dashboard/apps/${app.id}`);
  } catch (error) {
    if (error && typeof error === 'object' && 'digest' in error) throw error;
    return { error: error instanceof Error ? error.message : 'Could not create the app.' };
  }
}

export async function createProjectAction(
  _previous: DashboardActionState,
  formData: FormData,
): Promise<DashboardActionState> {
  const user = await requireUser();
  const workspace = await resolveWorkspace(
    user.id,
    typeof formData.get('workspaceId') === 'string' ? String(formData.get('workspaceId')) : null,
  );
  const parsed = createProjectSchema.safeParse({
    appId: formData.get('appId'),
    name: formData.get('name'),
  });
  if (!parsed.success) {
    return {
      error: 'Check the project details.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }
  try {
    const project = await createProject(user.id, workspace.id, parsed.data);
    revalidatePath('/dashboard');
    revalidatePath('/dashboard/projects');
    redirect(`/dashboard/projects/${project.projectId}`);
  } catch (error) {
    if (error && typeof error === 'object' && 'digest' in error) throw error;
    return { error: error instanceof Error ? error.message : 'Could not create the project.' };
  }
}

export async function duplicateProjectAction(projectId: string): Promise<void> {
  const user = await requireUser();
  const duplicated = await duplicateProject(user.id, projectId);
  revalidatePath('/dashboard');
  revalidatePath('/dashboard/projects');
  redirect(`/dashboard/projects/${duplicated.projectId}`);
}

export async function deleteProjectAction(projectId: string): Promise<void> {
  const user = await requireUser();
  await deleteProject(user.id, projectId);
  revalidatePath('/dashboard');
  revalidatePath('/dashboard/projects');
  redirect('/dashboard');
}
