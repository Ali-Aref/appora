import { apiErrorResponse, json } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { compareReleaseRevisions } from '@/lib/server/services/releases';
import { ApiError } from '@/lib/server/errors';

export const runtime = 'nodejs';

export async function GET(request: Request, context: { params: Promise<{ releaseId: string }> }) {
  try {
    const user = await requireApiUser();
    const { releaseId } = await context.params;
    const url = new URL(request.url);
    const from = Number(url.searchParams.get('from'));
    const to = Number(url.searchParams.get('to'));
    if (!Number.isInteger(from) || !Number.isInteger(to)) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Provide integer from and to revisions.');
    }
    return json(await compareReleaseRevisions(user.id, releaseId, from, to));
  } catch (error) {
    return apiErrorResponse(error);
  }
}
