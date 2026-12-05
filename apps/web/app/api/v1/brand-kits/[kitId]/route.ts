import { apiErrorResponse, json, readJson } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { deleteBrandKit, getBrandKit, updateBrandKit } from '@/lib/server/services/brand-kits';
import { resolveWorkspace } from '@/lib/server/workspace';

export const runtime = 'nodejs';

export async function GET(request: Request, context: { params: Promise<{ kitId: string }> }) {
  try {
    const user = await requireApiUser();
    const { kitId } = await context.params;
    const url = new URL(request.url);
    const workspace = await resolveWorkspace(user.id, url.searchParams.get('workspaceId'));
    const kit = await getBrandKit(user.id, workspace.id, kitId);
    return json({ brandKit: kit });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ kitId: string }> }) {
  try {
    const user = await requireApiUser();
    const { kitId } = await context.params;
    const url = new URL(request.url);
    const workspace = await resolveWorkspace(user.id, url.searchParams.get('workspaceId'));
    const input = await readJson(request);
    const kit = await updateBrandKit(user.id, workspace.id, kitId, input);
    return json({ brandKit: kit });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ kitId: string }> }) {
  try {
    const user = await requireApiUser();
    const { kitId } = await context.params;
    const url = new URL(request.url);
    const workspace = await resolveWorkspace(user.id, url.searchParams.get('workspaceId'));
    await deleteBrandKit(user.id, workspace.id, kitId);
    return new Response(null, { status: 204 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
