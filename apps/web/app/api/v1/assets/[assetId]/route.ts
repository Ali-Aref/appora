import { updateAssetSchema } from '@appora/contracts';
import { apiErrorResponse, json, parseBody, readJson } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import {
  deleteAsset,
  requireAssetAccess,
  updateAssetMetadata,
} from '@/lib/server/services/assets';

export const runtime = 'nodejs';

export async function GET(
  _request: Request,
  context: { params: Promise<{ assetId: string }> },
) {
  try {
    const user = await requireApiUser();
    const { assetId } = await context.params;
    const asset = await requireAssetAccess(user.id, assetId);
    return json({
      asset: {
        id: asset.id,
        workspaceId: asset.workspaceId,
        projectId: asset.projectId,
        originalName: asset.originalName,
        mimeType: asset.mimeType,
      },
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ assetId: string }> },
) {
  try {
    const user = await requireApiUser();
    const { assetId } = await context.params;
    const input = parseBody(updateAssetSchema, await readJson(request));
    const asset = await updateAssetMetadata(user.id, assetId, input);
    return json({ asset });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ assetId: string }> },
) {
  try {
    const user = await requireApiUser();
    const { assetId } = await context.params;
    await deleteAsset(user.id, assetId);
    return new Response(null, { status: 204 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
