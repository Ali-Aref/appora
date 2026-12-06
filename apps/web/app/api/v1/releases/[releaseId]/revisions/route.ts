import { apiErrorResponse, json } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { getReleaseTimeline } from '@/lib/server/services/releases';

export const runtime = 'nodejs';

export async function GET(_request: Request, context: { params: Promise<{ releaseId: string }> }) {
  try {
    const user = await requireApiUser();
    const { releaseId } = await context.params;
    return json(await getReleaseTimeline(user.id, releaseId));
  } catch (error) {
    return apiErrorResponse(error);
  }
}
