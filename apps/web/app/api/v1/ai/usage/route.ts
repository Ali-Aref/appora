import { apiErrorResponse, json } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { getAiUsageSummary } from '@/lib/server/services/ai';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    const user = await requireApiUser();
    const url = new URL(request.url);
    const workspaceId = url.searchParams.get('workspaceId');
    if (!workspaceId) {
      return json(
        { error: { code: 'VALIDATION_ERROR', message: 'workspaceId is required.' } },
        { status: 400 },
      );
    }
    const days = Number(url.searchParams.get('days') ?? 30);
    return json({ usage: await getAiUsageSummary(user.id, workspaceId, days) });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
