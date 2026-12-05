import { apiErrorResponse, json } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { setTemplateFavorite } from '@/lib/server/services/templates';

export const runtime = 'nodejs';

export async function POST(
  _request: Request,
  context: { params: Promise<{ templateId: string }> },
) {
  try {
    const user = await requireApiUser();
    const { templateId } = await context.params;
    await setTemplateFavorite({ userId: user.id, templateId, favorite: true });
    return json({ favorite: true });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ templateId: string }> },
) {
  try {
    const user = await requireApiUser();
    const { templateId } = await context.params;
    await setTemplateFavorite({ userId: user.id, templateId, favorite: false });
    return json({ favorite: false });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
