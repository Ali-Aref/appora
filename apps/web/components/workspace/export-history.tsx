'use client';

import {
  Badge,
  Button,
  Panel,
  PanelBody,
  PanelDescription,
  PanelHeader,
  PanelTitle,
  toast,
} from '@appora/ui';
import { Download, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

type ExportHistoryJob = {
  id: string;
  releaseId: string;
  releaseName: string;
  releaseVersion: string;
  revision: number;
  status: 'queued' | 'processing' | 'completed' | 'failed' | 'cancelled';
  fileCount: number;
  completedFiles: number;
  reusedFileCount: number;
  error: string | null;
  createdAt: string;
  completedAt: string | null;
  downloadUrl: string | null;
};

export function ExportHistory({ projectId }: { projectId: string }) {
  const [jobs, setJobs] = useState<ExportHistoryJob[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/v1/exports?projectId=${encodeURIComponent(projectId)}`, {
        cache: 'no-store',
      });
      const body = (await response.json().catch(() => null)) as {
        jobs?: ExportHistoryJob[];
        error?: { message?: string };
      } | null;
      if (!response.ok || !body?.jobs) {
        throw new Error(
          body?.error?.message ?? `Could not load export history (${response.status}).`,
        );
      }
      setJobs(body.jobs);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load export history.');
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function retry(jobId: string) {
    try {
      const response = await fetch(`/api/v1/exports/${jobId}/retry`, { method: 'POST' });
      const body = (await response.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      if (!response.ok) throw new Error(body?.error?.message ?? 'Could not retry the export.');
      toast.info('Export re-queued');
      await load();
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : 'Could not retry the export.');
    }
  }

  return (
    <Panel>
      <PanelHeader>
        <div>
          <PanelTitle>Export history</PanelTitle>
          <PanelDescription>
            Every ZIP keeps its source release, immutable revision, target selections and status.
          </PanelDescription>
        </div>
        <div className="flex items-center gap-1.5">
          <Badge variant="outline" className="text-[8px]">
            {jobs.length}
          </Badge>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Refresh export history"
            loading={loading}
            onClick={() => void load()}
          >
            <RefreshCw aria-hidden />
          </Button>
        </div>
      </PanelHeader>
      <PanelBody className="space-y-1.5">
        {error ? <p className="text-[10px] text-[var(--danger)]">{error}</p> : null}
        {jobs.length === 0 ? (
          <p className="text-[11px] text-[var(--muted-foreground)]">
            No exports yet. Open the studio, validate the design and create a store ZIP.
          </p>
        ) : (
          jobs.map((job) => (
            <div
              key={job.id}
              className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--border)] px-2.5 py-2"
            >
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[var(--foreground)]">
                  {job.releaseName} · {job.releaseVersion}
                  <Badge
                    variant={
                      job.status === 'completed'
                        ? 'success'
                        : job.status === 'failed' || job.status === 'cancelled'
                          ? 'danger'
                          : 'outline'
                    }
                    className="text-[8px]"
                  >
                    {job.status}
                  </Badge>
                </p>
                <p className="text-[10px] text-[var(--muted-foreground)]">
                  Revision {job.revision} · {job.completedFiles}/{job.fileCount} files
                  {job.reusedFileCount > 0 ? ` · ${job.reusedFileCount} reused` : ''} ·{' '}
                  {new Date(job.createdAt).toLocaleString()}
                </p>
                {job.error ? (
                  <p className="text-[9px] leading-3 text-[var(--danger)]">{job.error}</p>
                ) : null}
              </div>
              {job.downloadUrl ? (
                <Button asChild variant="secondary" size="sm" className="h-6 px-2 text-[9px]">
                  <a href={job.downloadUrl}>
                    <Download aria-hidden /> Download
                  </a>
                </Button>
              ) : null}
              {job.status === 'failed' || job.status === 'cancelled' ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-[9px]"
                  onClick={() => void retry(job.id)}
                >
                  <RefreshCw aria-hidden /> Retry
                </Button>
              ) : null}
            </div>
          ))
        )}
      </PanelBody>
    </Panel>
  );
}
