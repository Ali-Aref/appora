import type { Metadata } from 'next';
import { DashboardShell } from '@/components/dashboard-shell';
import { signOutAction } from '@/app/(auth)/actions';
import { requireAdmin } from '@/lib/server/session';
import { listWorkspacesForUser } from '@/lib/server/services/users';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Administration',
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  const memberships = await listWorkspacesForUser(user.id);
  return (
    <DashboardShell
      user={{ name: user.name, email: user.email }}
      workspace={memberships[0] ?? null}
      workspaces={memberships}
      signOutAction={signOutAction}
      admin
    >
      {children}
    </DashboardShell>
  );
}
