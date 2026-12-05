import { instantiateTemplateSchema } from '@appora/contracts';
import { apiErrorResponse, json, parseBody, readJson } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { instantiateTemplate } from '@/lib/server/services/templates';
import { resolveWorkspace } from '@/lib/server/workspace';

export const runtime = 'nodejs';

export async function POST(request: Request, context: { params: Promise<{ templateId: string }> }) {
  try {
    const user = await requireApiUser();
    const { templateId } = await context.params;
    const url = new URL(request.url);
    const workspace = await resolveWorkspace(user.id, url.searchParams.get('workspaceId'));
    const input = parseBody(instantiateTemplateSchema, await readJson(request));
    const project = await instantiateTemplate({
      userId: user.id,
      workspaceId: workspace.id,
      templateId,
      appId: input.appId,
      name: input.name,
      version: input.version,
    });
    return json({ project }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
