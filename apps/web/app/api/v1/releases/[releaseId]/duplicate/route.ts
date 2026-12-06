import { apiErrorResponse, json, readJson } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { duplicateRelease } from '@/lib/server/services/releases';

export const runtime = 'nodejs';

export async function POST(request: Request, context: { params: Promise<{ releaseId: string }> }) {
  try {
    const user = await requireApiUser();
    const { releaseId } = await context.params;
    const release = await duplicateRelease(user.id, releaseId, await readJson(request));
    return json({ release }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
