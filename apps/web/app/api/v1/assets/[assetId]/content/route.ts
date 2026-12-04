import { requireAssetAccess, readAssetBytes } from '@/lib/server/services/assets';
import { apiErrorResponse } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';

export const runtime = 'nodejs';

export async function GET(
  _request: Request,
  context: { params: Promise<{ assetId: string }> },
) {
  try {
    const user = await requireApiUser();
    const { assetId } = await context.params;
    const asset = await requireAssetAccess(user.id, assetId);
    const file = await readAssetBytes(user.id, assetId, 'content');
    return new Response(new Uint8Array(file.bytes), {
      headers: {
        'Content-Type': file.mimeType,
        'Content-Length': String(file.bytes.byteLength),
        'Content-Disposition': `inline; filename="${file.originalName.replace(/["\\\r\n]/g, '_')}"`,
        'Cache-Control': 'private, max-age=60',
        'X-Content-Type-Options': 'nosniff',
        'Cross-Origin-Resource-Policy': 'same-origin',
        'X-Appora-Asset-Id': asset.id,
      },
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
