import { createAssetFolderSchema } from '@appora/contracts';
import { apiErrorResponse, json, parseBody, readJson } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { createAssetFolder, listAssetFolders } from '@/lib/server/services/assets';
import { resolveWorkspace } from '@/lib/server/workspace';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    const user = await requireApiUser();
    const url = new URL(request.url);
    const workspace = await resolveWorkspace(user.id, url.searchParams.get('workspaceId'));
    const folders = await listAssetFolders(user.id, workspace.id);
    return json({ folders });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const url = new URL(request.url);
    const workspace = await resolveWorkspace(user.id, url.searchParams.get('workspaceId'));
    const input = parseBody(createAssetFolderSchema, await readJson(request));
    const folder = await createAssetFolder(user.id, workspace.id, input.name);
    return json({ folder }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
