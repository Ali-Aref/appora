import { apiErrorResponse, json } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { duplicateApp } from '@/lib/server/services/apps';

export const runtime = 'nodejs';

export async function POST(_request: Request, context: { params: Promise<{ appId: string }> }) {
  try {
    const user = await requireApiUser();
    const { appId } = await context.params;
    const duplicated = await duplicateApp(user.id, appId);
    return json({ appId: duplicated.appId }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
