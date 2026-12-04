import { createAppSchema } from '@appora/contracts';
import { apiErrorResponse, json, parseBody, readJson } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { createApp, listApps } from '@/lib/server/services/apps';
import { resolveWorkspace } from '@/lib/server/workspace';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    const user = await requireApiUser();
    const url = new URL(request.url);
    const workspace = await resolveWorkspace(user.id, url.searchParams.get('workspaceId'));
    const apps = await listApps(user.id, workspace.id);
    return json({ apps });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const url = new URL(request.url);
    const workspace = await resolveWorkspace(user.id, url.searchParams.get('workspaceId'));
    const input = parseBody(createAppSchema, await readJson(request));
    const app = await createApp(user.id, workspace.id, input);
    return json({ app }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
