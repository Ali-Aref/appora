import { templateStatusSchema } from '@appora/contracts';
import { apiErrorResponse, json, parseBody, readJson } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { getTemplate, updateTemplateStatus } from '@/lib/server/services/templates';
import { resolveWorkspace } from '@/lib/server/workspace';

export const runtime = 'nodejs';

export async function GET(request: Request, context: { params: Promise<{ templateId: string }> }) {
  try {
    const user = await requireApiUser();
    const { templateId } = await context.params;
    const url = new URL(request.url);
    const workspace = await resolveWorkspace(user.id, url.searchParams.get('workspaceId'));
    const versionParam = url.searchParams.get('version');
    const template = await getTemplate(
      user.id,
      workspace.id,
      templateId,
      versionParam ? Number(versionParam) : undefined,
    );
    return json({ template });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ templateId: string }> },
) {
  try {
    const user = await requireApiUser();
    const { templateId } = await context.params;
    const url = new URL(request.url);
    const workspace = await resolveWorkspace(user.id, url.searchParams.get('workspaceId'));
    const body = (await readJson(request)) as { status?: unknown };
    const status = parseBody(templateStatusSchema, body.status);
    await updateTemplateStatus({
      userId: user.id,
      workspaceId: workspace.id,
      templateId,
      status,
    });
    return json({ ok: true });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
