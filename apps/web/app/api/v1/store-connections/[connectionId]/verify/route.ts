import { apiErrorResponse, json } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { verifyStoreConnection } from '@/lib/server/services/store-connections';

export const runtime = 'nodejs';

export async function POST(
  _request: Request,
  context: { params: Promise<{ connectionId: string }> },
) {
  try {
    const user = await requireApiUser();
    const { connectionId } = await context.params;
    const connection = await verifyStoreConnection(user, connectionId);
    return json({ connection });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
