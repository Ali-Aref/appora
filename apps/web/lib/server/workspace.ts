import 'server-only';
import { requireWorkspaceMembership, listWorkspacesForUser, type WorkspaceSummary } from './services/users';
import { ValidationError } from './errors';

export async function resolveWorkspace(
  userId: string,
  requestedWorkspaceId?: string | null,
): Promise<WorkspaceSummary> {
  if (requestedWorkspaceId) {
    return requireWorkspaceMembership(userId, requestedWorkspaceId);
  }
  const workspaces = await listWorkspacesForUser(userId);
  const first = workspaces[0];
  if (!first) {
    throw new ValidationError('No workspace is available for this account.');
  }
  return first;
}
