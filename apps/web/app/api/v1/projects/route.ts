import { createProjectSchema } from '@appora/contracts';
import { apiErrorResponse, json, parseBody, readJson } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { createProject, listProjects } from '@/lib/server/services/projects';
import { resolveWorkspace } from '@/lib/server/workspace';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    const user = await requireApiUser();
    const url = new URL(request.url);
    const workspace = await resolveWorkspace(user.id, url.searchParams.get('workspaceId'));
    const projects = await listProjects(user.id, workspace.id, url.searchParams.get('q') ?? '');
    return json({ projects });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const url = new URL(request.url);
    const workspace = await resolveWorkspace(user.id, url.searchParams.get('workspaceId'));
    const input = parseBody(createProjectSchema, await readJson(request));
    const project = await createProject(user.id, workspace.id, input);
    return json({ project }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
