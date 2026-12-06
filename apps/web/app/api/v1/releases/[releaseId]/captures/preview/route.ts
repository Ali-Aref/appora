import { apiErrorResponse, json, readJson } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { previewReleaseCaptureReplacement } from '@/lib/server/services/projects';
import type { SemanticCaptureQuery } from '@appora/release-core';

export const runtime = 'nodejs';

export async function POST(request: Request, context: { params: Promise<{ releaseId: string }> }) {
  try {
    const user = await requireApiUser();
    const { releaseId } = await context.params;
    return json(
      await previewReleaseCaptureReplacement(
        user.id,
        releaseId,
        (await readJson(request)) as SemanticCaptureQuery,
      ),
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
