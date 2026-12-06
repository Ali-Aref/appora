import { apiErrorResponse, json, readJson } from '@/lib/server/api';
import { assertSameOrigin } from '@/lib/server/request-security';
import { requireApiUser } from '@/lib/server/session';
import { generateHeadlines } from '@/lib/server/services/ai';

export const runtime = 'nodejs';
export const maxDuration = 30;

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireApiUser();
    return json(await generateHeadlines(user.id, await readJson(request)));
  } catch (error) {
    return apiErrorResponse(error);
  }
}
