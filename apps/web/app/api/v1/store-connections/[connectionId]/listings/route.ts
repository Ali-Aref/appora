import { apiErrorResponse, json } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { listRemoteStoreListings } from '@/lib/server/services/store-connections';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function GET(
  request: Request,
  context: { params: Promise<{ connectionId: string }> },
) {
  try {
    const user = await requireApiUser();
    const { connectionId } = await context.params;
    const url = new URL(request.url);
    const remoteAppId = url.searchParams.get('remoteAppId') ?? '';
    const listings = await listRemoteStoreListings(user.id, connectionId, remoteAppId);
    return json({ listings });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
