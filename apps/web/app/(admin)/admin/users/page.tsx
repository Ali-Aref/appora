import type { Metadata } from 'next';
import { Badge, Button } from '@appora/ui';
import { KeyRound, Users } from 'lucide-react';
import {
  AdminNotice,
  AdminPageHeader,
  AdminPanel,
  FormRow,
  StatCard,
} from '@/components/admin/admin-ui';
import { requireAdmin } from '@/lib/server/session';
import { listAdminWorkspaces } from '@/lib/server/services/admin';
import { listUsersForAdmin } from '@/lib/server/services/users';
import { adminRoleAction } from '../actions';

export const metadata: Metadata = { title: 'User and workspace administration' };

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; error?: string }>;
}) {
  const actor = await requireAdmin();
  const params = await searchParams;
  const [users, workspaces] = await Promise.all([listUsersForAdmin(), listAdminWorkspaces()]);

  return (
    <div>
      <AdminPageHeader
        title="Users & workspaces"
        description="Platform roles control access to this console. Workspace membership remains the only path to private apps, projects and captures; administrators do not gain automatic membership."
        actions={
          <Badge variant="outline" className="gap-1">
            <Users aria-hidden className="size-3" /> {users.length} accounts
          </Badge>
        }
      />
      <AdminNotice notice={params.notice} error={params.error} />

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Accounts" value={users.length} />
        <StatCard
          label="Platform admins"
          value={users.filter((user) => user.platformRole === 'admin').length}
        />
        <StatCard label="Workspaces" value={workspaces.length} />
      </div>

      <AdminPanel
        className="mt-5"
        title="Accounts"
        description="Promote a trusted operator to platform admin. The last administrator cannot demote themselves from this screen."
      >
        <div className="space-y-2">
          {users.map((user) => (
            <div
              key={user.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border)] px-3 py-2"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-[12px] font-medium text-[var(--foreground)]">
                    {user.name}
                  </p>
                  <Badge variant={user.platformRole === 'admin' ? 'accent' : 'outline'}>
                    {user.platformRole}
                  </Badge>
                </div>
                <p className="text-[10px] text-[var(--muted-foreground)]">
                  {user.email} · {user.workspaceCount} workspace
                  {user.workspaceCount === 1 ? '' : 's'} · joined{' '}
                  {user.createdAt.toLocaleDateString()}
                </p>
              </div>
              <form action={adminRoleAction} className="flex items-center gap-1.5">
                <input type="hidden" name="userId" value={user.id} />
                <input
                  type="hidden"
                  name="platformRole"
                  value={user.platformRole === 'admin' ? 'member' : 'admin'}
                />
                <Button
                  type="submit"
                  size="sm"
                  variant={user.platformRole === 'admin' ? 'secondary' : 'primary'}
                  disabled={user.id === actor.id}
                >
                  <KeyRound aria-hidden />
                  {user.platformRole === 'admin' ? 'Demote' : 'Make admin'}
                </Button>
              </form>
            </div>
          ))}
        </div>
      </AdminPanel>

      <AdminPanel
        className="mt-5"
        title="Workspaces"
        description="Read-only inventory. Support access to private captures is a separate, explicitly audited action."
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[11px]">
            <thead className="text-[9px] uppercase tracking-wide text-[var(--subtle-foreground)]">
              <tr>
                <th className="px-2 py-2">Workspace</th>
                <th className="px-2 py-2">Owner</th>
                <th className="px-2 py-2">Members</th>
                <th className="px-2 py-2">Projects</th>
                <th className="px-2 py-2">Captures</th>
                <th className="px-2 py-2">Created</th>
              </tr>
            </thead>
            <tbody>
              {workspaces.map((workspace) => (
                <tr key={workspace.id} className="border-t border-[var(--border)]">
                  <td className="px-2 py-2 font-medium text-[var(--foreground)]">
                    {workspace.name}
                  </td>
                  <td className="px-2 py-2 text-[var(--muted-foreground)]">
                    {workspace.ownerName}
                    <span className="block text-[9px]">{workspace.ownerEmail}</span>
                  </td>
                  <td className="px-2 py-2 font-mono">{workspace.memberCount}</td>
                  <td className="px-2 py-2 font-mono">{workspace.projectCount}</td>
                  <td className="px-2 py-2 font-mono">{workspace.assetCount}</td>
                  <td className="px-2 py-2 text-[var(--muted-foreground)]">
                    {workspace.createdAt.toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </AdminPanel>

      <FormRow
        label="Role model"
        hint="Workspace roles (owner, admin, editor, viewer) are separate from the platform administrator role."
      >
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-[11px] leading-5 text-[var(--muted-foreground)]">
          A platform admin can publish templates and specifications and inspect exports, but cannot
          read a workspace capture without supplying a stated reason on the private-assets screen.
          That access writes an audit event with actor, workspace and reason.
        </div>
      </FormRow>
    </div>
  );
}
