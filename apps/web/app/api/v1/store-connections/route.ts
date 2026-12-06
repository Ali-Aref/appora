import { createStoreConnectionSchema } from '@appora/publish-core';
import { apiErrorResponse, json, parseBody, readJson } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import {
  createStoreConnection,
  listStoreConnections,
} from '@/lib/server/services/store-connections';
import { resolveWorkspace } from '@/lib/server/workspace';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    const user = await requireApiUser();
    const url = new URL(request.url);
    const workspace = await resolveWorkspace(user.id, url.searchParams.get('workspaceId'));
    const connections = await listStoreConnections(user.id, workspace.id);
    return json({ connections });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const url = new URL(request.url);
    const workspace = await resolveWorkspace(user.id, url.searchParams.get('workspaceId'));
    const input = parseBody(createStoreConnectionSchema, await readJson(request));
    const connection = await createStoreConnection(user, workspace.id, input);
    return json({ connection }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
