import { DashboardShell } from '@/components/dashboard-shell';
import { signOutAction } from '@/app/(auth)/actions';
import { requireUser } from '@/lib/server/session';
import { listWorkspacesForUser } from '@/lib/server/services/users';

export const dynamic = 'force-dynamic';

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const memberships = await listWorkspacesForUser(user.id);
  const current = memberships[0] ?? null;

  return (
    <DashboardShell
      user={{ name: user.name, email: user.email }}
      workspace={current}
      workspaces={memberships}
      signOutAction={signOutAction}
      admin={user.platformRole === 'admin'}
    >
      {children}
    </DashboardShell>
  );
}
