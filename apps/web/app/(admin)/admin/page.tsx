import type { Metadata } from 'next';
import { Badge, Panel, PanelBody, PanelDescription, PanelHeader, PanelTitle } from '@appora/ui';
import { Activity, FileClock, ShieldCheck, Users } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard-shell';
import { signOutAction } from '@/app/(auth)/actions';
import { requireUser } from '@/lib/server/session';
import { listWorkspacesForUser } from '@/lib/server/services/users';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Administration',
};

export default async function AdminPage() {
  const user = await requireUser();
  const workspaces = await listWorkspacesForUser(user.id);
  return (
    <DashboardShell
      user={{ name: user.name, email: user.email }}
      workspace={workspaces[0] ?? null}
      workspaces={workspaces}
      signOutAction={signOutAction}
      admin
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Badge variant="outline">Route group reserved</Badge>
          <h1 className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-[var(--foreground)]">
            Administration
          </h1>
          <p className="mt-2 max-w-2xl text-[13px] leading-6 text-[var(--muted-foreground)]">
            The protected admin area is scaffolded now so public, workspace, studio and admin boundaries
            are explicit from day one. Role-based administration and audit logging land in Sprint 10.
          </p>
        </div>
      </div>

      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { icon: Users, label: 'User administration', sprint: 'S10' },
          { icon: FileClock, label: 'Template publishing', sprint: 'S10' },
          { icon: Activity, label: 'Export monitoring', sprint: 'S07' },
          { icon: ShieldCheck, label: 'Audit events', sprint: 'S10' },
        ].map((item) => (
          <Panel key={item.label}>
            <PanelBody>
              <item.icon aria-hidden className="size-4 text-[var(--accent)]" />
              <p className="mt-4 text-[13px] font-medium text-[var(--foreground)]">{item.label}</p>
              <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">Planned for {item.sprint}</p>
            </PanelBody>
          </Panel>
        ))}
      </div>

      <Panel className="mt-5">
        <PanelHeader>
          <div>
            <PanelTitle>Why this page exists in S01</PanelTitle>
            <PanelDescription>
              Route structure is a foundation decision, not a feature checkbox.
            </PanelDescription>
          </div>
        </PanelHeader>
        <PanelBody className="grid gap-4 text-[13px] leading-6 text-[var(--muted-foreground)] sm:grid-cols-2">
          <p>
            Public marketing, authentication, workspace, studio and administration live in separate
            route groups. Each can enforce its own layout, metadata and access rules without leaking
            server components across boundaries.
          </p>
          <p>
            Admin controls will never expose private captures by default. Access will be explicit and
            audited, with role checks in the server layer rather than hidden navigation items.
          </p>
        </PanelBody>
      </Panel>
    </DashboardShell>
  );
}
