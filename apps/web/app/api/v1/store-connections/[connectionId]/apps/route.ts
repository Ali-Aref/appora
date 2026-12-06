import { mapStoreAppSchema } from '@appora/publish-core';
import { apiErrorResponse, json, parseBody, readJson } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import {
  listRemoteStoreApps,
  mapStoreConnectionApp,
} from '@/lib/server/services/store-connections';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function GET(
  _request: Request,
  context: { params: Promise<{ connectionId: string }> },
) {
  try {
    const user = await requireApiUser();
    const { connectionId } = await context.params;
    const result = await listRemoteStoreApps(user.id, connectionId);
    return json(result);
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ connectionId: string }> },
) {
  try {
    const user = await requireApiUser();
    const { connectionId } = await context.params;
    const input = parseBody(mapStoreAppSchema, await readJson(request));
    const mapping = await mapStoreConnectionApp(user, connectionId, input);
    return json({ mapping }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
