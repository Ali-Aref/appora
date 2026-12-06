import { apiErrorResponse, json, readJson } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { replaceReleaseCapture } from '@/lib/server/services/projects';
import type { SemanticCaptureQuery } from '@appora/release-core';

export const runtime = 'nodejs';

export async function POST(request: Request, context: { params: Promise<{ releaseId: string }> }) {
  try {
    const user = await requireApiUser();
    const { releaseId } = await context.params;
    const body = (await readJson(request)) as SemanticCaptureQuery & {
      assetId: string;
      baseRevision?: number;
    };
    return json(await replaceReleaseCapture(user.id, releaseId, body), { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
