import type { Metadata } from 'next';
import { Badge } from '@appora/ui';
import { Cpu } from 'lucide-react';
import { AdminPageHeader, StatCard, StatusBadge } from '@/components/admin/admin-ui';
import { AdminPanel } from '@/components/admin/admin-ui';
import { queueStatus } from '@/lib/server/queue-monitor';
import { requireAdmin } from '@/lib/server/session';
import { aiStatus } from '@/lib/server/services/ai';
import { getAdminDiagnostics } from '@/lib/server/services/admin';

export const metadata: Metadata = { title: 'Support diagnostics' };

export const dynamic = 'force-dynamic';

export default async function AdminDiagnosticsPage() {
  await requireAdmin();
  const [diagnostics, queue, ai] = await Promise.all([
    getAdminDiagnostics(),
    queueStatus(),
    Promise.resolve(aiStatus()),
  ]);

  return (
    <div>
      <AdminPageHeader
        title="Support diagnostics"
        description="Read-only runtime configuration and record counts. Secrets and storage paths are intentionally excluded. Use this page to confirm which database, queue and object-storage adapters are active before investigating a support report."
        actions={
          <Badge variant="outline" className="gap-1">
            <Cpu aria-hidden className="size-3" /> read-only
          </Badge>
        }
      />

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Users" value={diagnostics.counts.users} />
        <StatCard label="Workspaces" value={diagnostics.counts.workspaces} />
        <StatCard label="Projects" value={diagnostics.counts.projects} />
        <StatCard label="Assets" value={diagnostics.counts.assets} />
        <StatCard label="Releases" value={diagnostics.counts.releases} />
        <StatCard label="Design revisions" value={diagnostics.counts.revisions} />
        <StatCard label="Export jobs" value={diagnostics.counts.exportJobs} />
        <StatCard
          label="Failed exports"
          value={diagnostics.exportStatus.failed ?? 0}
          hint={`${diagnostics.exportStatus.processing ?? 0} processing · ${diagnostics.exportStatus.queued ?? 0} queued`}
        />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <AdminPanel
          title="Active adapters"
          description="Configuration values reported by the server environment schema."
        >
          <div className="space-y-2">
            {Object.entries(diagnostics.services).map(([key, value]) => (
              <div
                key={key}
                className="flex items-center justify-between gap-3 rounded-md border border-[var(--border)] px-3 py-2"
              >
                <span className="text-[11px] capitalize text-[var(--muted-foreground)]">{key}</span>
                <StatusBadge status={value} />
              </div>
            ))}
          </div>
        </AdminPanel>

        <AdminPanel
          title="Queue and AI operations"
          description="Operational safety limits and provider configuration. No secrets are shown."
        >
          <div className="space-y-2 text-[11px]">
            <div className="rounded-md border border-[var(--border)] px-3 py-2">
              <p className="flex items-center justify-between gap-2">
                <span className="text-[var(--muted-foreground)]">Queue mode</span>
                <StatusBadge status={queue.healthy ? queue.mode : `${queue.mode} · degraded`} />
              </p>
              <p className="mt-1 text-[9px] text-[var(--muted-foreground)]">
                {Object.entries(queue.counts)
                  .map(([status, count]) => `${status} ${count}`)
                  .join(' · ') || 'No export jobs yet'}
                {queue.oldestQueuedAt
                  ? ` · oldest queued ${new Date(queue.oldestQueuedAt).toLocaleString()}`
                  : ''}
              </p>
            </div>
            <div className="rounded-md border border-[var(--border)] px-3 py-2">
              <p className="flex items-center justify-between gap-2">
                <span className="text-[var(--muted-foreground)]">AI provider</span>
                <StatusBadge status={ai.enabled ? ai.provider : 'disabled'} />
              </p>
              <p className="mt-1 text-[9px] text-[var(--muted-foreground)]">
                {ai.model} · consent {ai.consentRequired ? 'required' : 'optional'} · policy{' '}
                {ai.policyVersion} · {ai.remote ? 'remote provider configured' : 'on-device only'}
              </p>
            </div>
          </div>
        </AdminPanel>

        <AdminPanel
          title="Recent audit trail"
          description="The same append-only events shown in the audit console."
        >
          <div className="space-y-2">
            {diagnostics.recentAudit.length === 0 ? (
              <p className="text-[11px] text-[var(--muted-foreground)]">No events yet.</p>
            ) : (
              diagnostics.recentAudit.map((event) => (
                <div
                  key={event.id}
                  className="border-b border-[var(--border)] pb-2 last:border-0 last:pb-0"
                >
                  <p className="text-[11px] text-[var(--foreground)]">{event.summary}</p>
                  <p className="text-[9px] text-[var(--muted-foreground)]">
                    {event.action} · {event.createdAt.toLocaleString()}
                  </p>
                </div>
              ))
            )}
          </div>
        </AdminPanel>
      </div>

      <AdminPanel
        className="mt-5"
        title="External checks"
        description="What this console cannot verify locally."
      >
        <ul className="list-disc space-y-1 pl-4 text-[11px] leading-5 text-[var(--muted-foreground)]">
          <li>
            App Store Connect and Google Play Console submission acceptance requires test accounts.
          </li>
          <li>
            Worker queue health requires Redis; the local fallback uses a detached worker process.
          </li>
          <li>
            Production object storage, CDN, off-host backups and the supported-browser matrix remain
            operator launch checks; see docs/operations/release-checklist.md.
          </li>
        </ul>
      </AdminPanel>
    </div>
  );
}
