import { apiErrorResponse } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { requireAssetAccess, readAssetBytes } from '@/lib/server/services/assets';

export const runtime = 'nodejs';

export async function GET(
  _request: Request,
  context: { params: Promise<{ assetId: string }> },
) {
  try {
    const user = await requireApiUser();
    const { assetId } = await context.params;
    await requireAssetAccess(user.id, assetId);
    const file = await readAssetBytes(user.id, assetId, 'thumbnail');
    return new Response(new Uint8Array(file.bytes), {
      headers: {
        'Content-Type': 'image/webp',
        'Content-Length': String(file.bytes.byteLength),
        'Cache-Control': 'private, max-age=300',
        'X-Content-Type-Options': 'nosniff',
        'Cross-Origin-Resource-Policy': 'same-origin',
      },
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
