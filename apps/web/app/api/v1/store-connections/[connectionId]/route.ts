import { apiErrorResponse, json, readJson } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import {
  getStoreConnection,
  revokeStoreConnection,
  updateStoreConnection,
} from '@/lib/server/services/store-connections';

export const runtime = 'nodejs';

export async function GET(
  _request: Request,
  context: { params: Promise<{ connectionId: string }> },
) {
  try {
    const user = await requireApiUser();
    const { connectionId } = await context.params;
    const connection = await getStoreConnection(user.id, connectionId);
    return json({ connection });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ connectionId: string }> },
) {
  try {
    const user = await requireApiUser();
    const { connectionId } = await context.params;
    const connection = await updateStoreConnection(user, connectionId, await readJson(request));
    return json({ connection });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ connectionId: string }> },
) {
  try {
    const user = await requireApiUser();
    const { connectionId } = await context.params;
    const connection = await revokeStoreConnection(user, connectionId);
    return json({ connection });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
