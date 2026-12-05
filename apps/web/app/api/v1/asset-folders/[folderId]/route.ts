import { createAssetFolderSchema } from '@appora/contracts';
import { apiErrorResponse, json, parseBody, readJson } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { deleteAssetFolder, renameAssetFolder } from '@/lib/server/services/assets';

export const runtime = 'nodejs';

export async function PATCH(request: Request, context: { params: Promise<{ folderId: string }> }) {
  try {
    const user = await requireApiUser();
    const { folderId } = await context.params;
    const input = parseBody(createAssetFolderSchema, await readJson(request));
    await renameAssetFolder(user.id, folderId, input.name);
    return json({ ok: true });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ folderId: string }> },
) {
  try {
    const user = await requireApiUser();
    const { folderId } = await context.params;
    await deleteAssetFolder(user.id, folderId);
    return new Response(null, { status: 204 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
