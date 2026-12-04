import { apiErrorResponse, json } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { duplicateProject } from '@/lib/server/services/projects';

export const runtime = 'nodejs';

export async function POST(
  _request: Request,
  context: { params: Promise<{ projectId: string }> },
) {
  try {
    const user = await requireApiUser();
    const { projectId } = await context.params;
    const duplicated = await duplicateProject(user.id, projectId);
    return json({ projectId: duplicated.projectId }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
