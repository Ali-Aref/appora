import { apiErrorResponse, json, readJson } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { createBrandKit, listBrandKits } from '@/lib/server/services/brand-kits';
import { resolveWorkspace } from '@/lib/server/workspace';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    const user = await requireApiUser();
    const url = new URL(request.url);
    const workspace = await resolveWorkspace(user.id, url.searchParams.get('workspaceId'));
    const kits = await listBrandKits(user.id, workspace.id);
    return json({ brandKits: kits });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const url = new URL(request.url);
    const workspace = await resolveWorkspace(user.id, url.searchParams.get('workspaceId'));
    const input = await readJson(request);
    const kit = await createBrandKit(user.id, workspace.id, input);
    return json({ brandKit: kit }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
