import { apiErrorResponse, json, readJson } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { getReleaseSummary, updateRelease } from '@/lib/server/services/releases';

export const runtime = 'nodejs';

export async function GET(_request: Request, context: { params: Promise<{ releaseId: string }> }) {
  try {
    const user = await requireApiUser();
    const { releaseId } = await context.params;
    return json({ release: await getReleaseSummary(user.id, releaseId) });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ releaseId: string }> }) {
  try {
    const user = await requireApiUser();
    const { releaseId } = await context.params;
    const release = await updateRelease(user.id, releaseId, await readJson(request));
    return json({ release });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ releaseId: string }> },
) {
  try {
    const user = await requireApiUser();
    const { releaseId } = await context.params;
    const release = await updateRelease(user.id, releaseId, { status: 'archived' });
    return json({ release });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
