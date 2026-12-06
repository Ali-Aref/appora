import { apiErrorResponse, json, readJson } from '@/lib/server/api';
import { assertSameOrigin } from '@/lib/server/request-security';
import { requireApiUser } from '@/lib/server/session';
import { getAiConsent, setAiConsent } from '@/lib/server/services/ai';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    const user = await requireApiUser();
    const workspaceId = new URL(request.url).searchParams.get('workspaceId');
    if (!workspaceId) {
      return json(
        { error: { code: 'VALIDATION_ERROR', message: 'workspaceId is required.' } },
        { status: 400 },
      );
    }
    return json({ consent: await getAiConsent(user.id, workspaceId) });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireApiUser();
    const consent = await setAiConsent(user.id, await readJson(request));
    return json({ consent });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
