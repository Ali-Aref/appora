import { apiErrorResponse, json } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { deleteCheckpoint } from '@/lib/server/services/releases';

export const runtime = 'nodejs';

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ releaseId: string; checkpointId: string }> },
) {
  try {
    const user = await requireApiUser();
    const { releaseId, checkpointId } = await context.params;
    await deleteCheckpoint(user.id, releaseId, checkpointId);
    return json({ deleted: true });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
