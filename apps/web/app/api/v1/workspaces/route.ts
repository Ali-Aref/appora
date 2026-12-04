import { apiErrorResponse, json } from '@/lib/server/api';
import { requireApiUser } from '@/lib/server/session';
import { listWorkspacesForUser } from '@/lib/server/services/users';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const user = await requireApiUser();
    const workspaces = await listWorkspacesForUser(user.id);
    return json({ workspaces });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
