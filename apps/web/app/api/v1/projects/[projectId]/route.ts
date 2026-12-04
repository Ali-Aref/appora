import { updateProjectSchema } from '@appora/contracts';
import { apiErrorResponse, json, parseBody, readJson } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import {
  deleteProject,
  getProjectDetail,
  renameProject,
} from '@/lib/server/services/projects';

export const runtime = 'nodejs';

export async function GET(_request: Request, context: { params: Promise<{ projectId: string }> }) {
  try {
    const user = await requireApiUser();
    const { projectId } = await context.params;
    const detail = await getProjectDetail(user.id, projectId);
    return json({
      project: detail.project,
      app: detail.app,
      release: detail.release,
      releaseCount: detail.releaseCount,
      revision: detail.revision
        ? { revision: detail.revision.revision, updatedAt: detail.revision.createdAt }
        : null,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ projectId: string }> }) {
  try {
    const user = await requireApiUser();
    const { projectId } = await context.params;
    const input = parseBody(updateProjectSchema, await readJson(request));
    await renameProject(user.id, projectId, input.name);
    const detail = await getProjectDetail(user.id, projectId);
    return json({ project: detail.project });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ projectId: string }> }) {
  try {
    const user = await requireApiUser();
    const { projectId } = await context.params;
    await deleteProject(user.id, projectId);
    return new Response(null, { status: 204 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
