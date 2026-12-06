import type { Metadata } from 'next';
import {
  Badge,
  Button,
  Panel,
  PanelBody,
  PanelDescription,
  PanelHeader,
  PanelTitle,
} from '@appora/ui';
import {
  Activity,
  ArrowRight,
  FileText,
  KeyRound,
  LayoutTemplate,
  Ruler,
  ShieldCheck,
  Smartphone,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { AdminPageHeader, StatCard, StatusBadge } from '@/components/admin/admin-ui';
import { requireAdmin } from '@/lib/server/session';
import { getAdminOverview } from '@/lib/server/services/admin';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Administration overview',
};

const links = [
  { href: '/admin/templates', label: 'Publish templates', icon: LayoutTemplate },
  { href: '/admin/store-specs', label: 'Store specifications', icon: Ruler },
  { href: '/admin/devices', label: 'Device assets', icon: Smartphone },
  { href: '/admin/users', label: 'Users & workspaces', icon: Users },
  { href: '/admin/exports', label: 'Export monitor', icon: Activity },
  { href: '/admin/content', label: 'Content management', icon: FileText },
  { href: '/admin/audit', label: 'Audit log', icon: ShieldCheck },
];

export default async function AdminPage() {
  const user = await requireAdmin();
  const overview = await getAdminOverview();
  return (
    <div>
      <AdminPageHeader
        title="Platform administration"
        description={`Signed in as ${user.email}. Every administrative change and private-capture access is recorded in the audit log. Non-admins are redirected before this layout renders.`}
        actions={
          <Badge variant="outline" className="gap-1">
            <KeyRound aria-hidden className="size-3" /> Platform admin
          </Badge>
        }
      />

      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Users" value={overview.users} hint={`${overview.workspaces} workspaces`} />
        <StatCard label="Projects" value={overview.projects} hint={`${overview.assets} captures`} />
        <StatCard
          label="Published templates"
          value={overview.publishedPlatformTemplates}
          hint={`${overview.privateTemplates} private templates`}
        />
        <StatCard
          label="Exports"
          value={overview.exports.completed}
          hint={`${overview.exports.queued} queued · ${overview.exports.failed} failed`}
        />
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <Panel>
          <PanelHeader>
            <div>
              <PanelTitle>Administration</PanelTitle>
              <PanelDescription>
                Role-protected tooling for the public catalogue, specifications and support.
              </PanelDescription>
            </div>
          </PanelHeader>
          <PanelBody className="grid gap-2 sm:grid-cols-2">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="group flex items-center gap-3 rounded-lg border border-[var(--border)] px-3 py-3 transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-muted)]"
              >
                <span className="grid size-8 place-items-center rounded-md bg-[var(--accent-soft)] text-[var(--accent-soft-foreground)]">
                  <link.icon aria-hidden className="size-4" />
                </span>
                <span className="flex-1 text-[12px] font-medium text-[var(--foreground)]">
                  {link.label}
                </span>
                <ArrowRight
                  aria-hidden
                  className="size-3.5 text-[var(--muted-foreground)] transition-transform group-hover:translate-x-0.5"
                />
              </Link>
            ))}
            <Button asChild variant="secondary" className="justify-start sm:col-span-2">
              <Link href="/admin/diagnostics">
                Support diagnostics and service health
                <ArrowRight aria-hidden />
              </Link>
            </Button>
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader>
            <div>
              <PanelTitle>Recent audit events</PanelTitle>
              <PanelDescription>Newest first, append-only.</PanelDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin/audit">Open log</Link>
            </Button>
          </PanelHeader>
          <PanelBody className="space-y-3">
            {overview.recentAudit.length === 0 ? (
              <p className="text-[12px] text-[var(--muted-foreground)]">No audit events yet.</p>
            ) : (
              overview.recentAudit.map((event) => (
                <div
                  key={event.id}
                  className="border-b border-[var(--border)] pb-2 last:border-0 last:pb-0"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline" className="font-mono text-[9px]">
                      {event.action}
                    </Badge>
                    <span className="text-[10px] text-[var(--subtle-foreground)]">
                      {event.createdAt.toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-5 text-[var(--muted-foreground)]">
                    {event.summary}
                  </p>
                </div>
              ))
            )}
          </PanelBody>
        </Panel>
      </div>

      <Panel className="mt-5">
        <PanelHeader>
          <div>
            <PanelTitle>Runtime services</PanelTitle>
            <PanelDescription>Configuration only; no secrets are shown.</PanelDescription>
          </div>
        </PanelHeader>
        <PanelBody className="grid gap-3 text-[11px] sm:grid-cols-4">
          {Object.entries(overview.services).map(([key, value]) => (
            <div
              key={key}
              className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-3"
            >
              <p className="capitalize text-[var(--subtle-foreground)]">{key}</p>
              <div className="mt-1.5">
                <StatusBadge status={value} />
              </div>
            </div>
          ))}
        </PanelBody>
      </Panel>
    </div>
  );
}
