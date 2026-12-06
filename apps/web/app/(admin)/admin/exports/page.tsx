import type { Metadata } from 'next';
import { Badge, Button } from '@appora/ui';
import { Activity, RotateCcw, XCircle } from 'lucide-react';
import {
  AdminNotice,
  AdminPageHeader,
  AdminPanel,
  StatCard,
  StatusBadge,
} from '@/components/admin/admin-ui';
import { requireAdmin } from '@/lib/server/session';
import { adminListExportJobs } from '@/lib/server/services/exports';
import { adminCancelExportAction, adminRetryExportAction } from '../actions';

export const metadata: Metadata = { title: 'Export monitoring' };

export default async function AdminExportsPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; error?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const jobs = await adminListExportJobs(80);
  const counts = jobs.reduce<Record<string, number>>((current, job) => {
    current[job.status] = (current[job.status] ?? 0) + 1;
    return current;
  }, {});

  return (
    <div>
      <AdminPageHeader
        title="Export monitor"
        description="Cross-workspace job status for support. Downloads remain workspace-authorized; administrators can only cancel or retry a job, and both actions are audited."
        actions={
          <Badge variant="outline" className="gap-1">
            <Activity aria-hidden className="size-3" /> latest {jobs.length}
          </Badge>
        }
      />
      <AdminNotice notice={params.notice} error={params.error} />

      <div className="mt-6 grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {(['queued', 'processing', 'completed', 'failed', 'cancelled'] as const).map((status) => (
          <StatCard key={status} label={status} value={counts[status] ?? 0} />
        ))}
      </div>

      <AdminPanel
        className="mt-5"
        title="Recent jobs"
        description="Newest first. The public download route still requires workspace membership."
      >
        {jobs.length === 0 ? (
          <p className="text-[12px] text-[var(--muted-foreground)]">No export jobs yet.</p>
        ) : (
          <div className="space-y-2">
            {jobs.map((job) => (
              <div
                key={job.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border)] px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-[12px] font-medium text-[var(--foreground)]">
                      {job.projectName} · {job.releaseVersion}
                    </p>
                    <StatusBadge status={job.status} />
                    <Badge variant="outline" className="font-mono text-[9px]">
                      r{job.revision}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-[10px] text-[var(--muted-foreground)]">
                    {job.workspaceName}
                    {job.ownerEmail ? ` · ${job.ownerEmail}` : ''} · {job.fileCount} files ·{' '}
                    {job.reusedFileCount} reused · started {job.createdAt.toLocaleString()}
                  </p>
                  {job.error ? (
                    <p className="mt-1 max-w-2xl truncate text-[10px] text-[var(--danger)]">
                      {job.error}
                    </p>
                  ) : null}
                </div>
                <div className="flex items-center gap-1">
                  {job.status !== 'completed' && job.status !== 'cancelled' ? (
                    <form action={adminCancelExportAction}>
                      <input type="hidden" name="jobId" value={job.id} />
                      <Button type="submit" size="sm" variant="secondary">
                        <XCircle aria-hidden /> Cancel
                      </Button>
                    </form>
                  ) : null}
                  {job.status === 'failed' || job.status === 'cancelled' ? (
                    <form action={adminRetryExportAction}>
                      <input type="hidden" name="jobId" value={job.id} />
                      <Button type="submit" size="sm">
                        <RotateCcw aria-hidden /> Retry
                      </Button>
                    </form>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </AdminPanel>
    </div>
  );
}
