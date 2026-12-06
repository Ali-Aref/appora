import { apiErrorResponse, json, readJson } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { restoreRevisionAsNew } from '@/lib/server/services/releases';

export const runtime = 'nodejs';

export async function POST(request: Request, context: { params: Promise<{ releaseId: string }> }) {
  try {
    const user = await requireApiUser();
    const { releaseId } = await context.params;
    const result = await restoreRevisionAsNew(user.id, releaseId, await readJson(request));
    return json(result);
  } catch (error) {
    return apiErrorResponse(error);
  }
}
