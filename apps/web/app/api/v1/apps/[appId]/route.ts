import { updateAppSchema } from '@appora/contracts';
import { apiErrorResponse, json, parseBody, readJson } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { deleteApp, requireAppAccess, updateApp } from '@/lib/server/services/apps';

export const runtime = 'nodejs';

export async function GET(_request: Request, context: { params: Promise<{ appId: string }> }) {
  try {
    const user = await requireApiUser();
    const { appId } = await context.params;
    return json({ app: await requireAppAccess(user.id, appId) });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ appId: string }> }) {
  try {
    const user = await requireApiUser();
    const { appId } = await context.params;
    const input = parseBody(updateAppSchema, await readJson(request));
    return json({ app: await updateApp(user.id, appId, input) });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ appId: string }> }) {
  try {
    const user = await requireApiUser();
    const { appId } = await context.params;
    await deleteApp(user.id, appId);
    return new Response(null, { status: 204 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
