import { apiErrorResponse, json, readJson } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { createCheckpoint, getReleaseTimeline } from '@/lib/server/services/releases';

export const runtime = 'nodejs';

export async function GET(_request: Request, context: { params: Promise<{ releaseId: string }> }) {
  try {
    const user = await requireApiUser();
    const { releaseId } = await context.params;
    const timeline = await getReleaseTimeline(user.id, releaseId);
    return json({ checkpoints: timeline.checkpoints });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request, context: { params: Promise<{ releaseId: string }> }) {
  try {
    const user = await requireApiUser();
    const { releaseId } = await context.params;
    const checkpoint = await createCheckpoint(user.id, releaseId, await readJson(request));
    return json({ checkpoint }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
