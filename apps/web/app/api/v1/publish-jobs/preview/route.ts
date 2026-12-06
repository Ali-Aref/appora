import { publishPreviewRequestSchema } from '@appora/publish-core';
import { apiErrorResponse, json, parseBody, readJson } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { previewPublishPlan } from '@/lib/server/services/publishing';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const input = parseBody(publishPreviewRequestSchema, await readJson(request));
    const plan = await previewPublishPlan(user, input);
    return json({ plan });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
