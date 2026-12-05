import { saveProjectAsTemplateSchema } from '@appora/contracts';
import { apiErrorResponse, json, parseBody, readJson } from '@/lib/server/api';
import { ValidationError } from '@/lib/server/errors';
import { requireApiUser } from '@/lib/server/session';
import { listTemplates, saveProjectAsTemplate } from '@/lib/server/services/templates';
import { resolveWorkspace } from '@/lib/server/workspace';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    const user = await requireApiUser();
    const url = new URL(request.url);
    const workspace = await resolveWorkspace(user.id, url.searchParams.get('workspaceId'));
    const templates = await listTemplates(user.id, workspace.id, {
      q: url.searchParams.get('q') ?? undefined,
      category: url.searchParams.get('category') ?? undefined,
      style: url.searchParams.get('style') ?? undefined,
      deviceFamily: url.searchParams.get('deviceFamily') ?? undefined,
      platform: url.searchParams.get('platform') ?? undefined,
      favoritesOnly: url.searchParams.get('favorites') === 'true',
      includeDrafts: url.searchParams.get('drafts') === 'true',
    });
    return json({ templates });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const url = new URL(request.url);
    const projectId = url.searchParams.get('projectId');
    if (!projectId) throw new ValidationError('Provide the projectId query parameter.');
    const input = parseBody(saveProjectAsTemplateSchema, await readJson(request));
    const template = await saveProjectAsTemplate({
      userId: user.id,
      projectId,
      data: input,
    });
    return json({ template }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
