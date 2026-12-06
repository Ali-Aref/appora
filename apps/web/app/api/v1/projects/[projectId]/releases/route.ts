import { apiErrorResponse, json, readJson } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { createRelease, listReleases } from '@/lib/server/services/releases';

export const runtime = 'nodejs';

export async function GET(request: Request, context: { params: Promise<{ projectId: string }> }) {
  try {
    const user = await requireApiUser();
    const { projectId } = await context.params;
    const includeArchived = new URL(request.url).searchParams.get('includeArchived') === 'true';
    return json({ releases: await listReleases(user.id, projectId, { includeArchived }) });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request, context: { params: Promise<{ projectId: string }> }) {
  try {
    const user = await requireApiUser();
    const { projectId } = await context.params;
    const release = await createRelease(user.id, projectId, await readJson(request));
    return json({ release }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
