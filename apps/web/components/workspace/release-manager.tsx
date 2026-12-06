'use client';

import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Panel,
  PanelBody,
  PanelDescription,
  PanelHeader,
  PanelTitle,
  toast,
} from '@appora/ui';
import type { DesignDocument } from '@appora/design-document';
import type { RevisionComparison } from '@appora/release-core';
import { Archive, GitCompare, History, Plus, Save, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { ArtboardThumbnail } from '@/components/studio/artboard-thumbnail';
import type { StudioAsset } from '@/lib/studio/store';

export type ReleaseView = {
  id: string;
  projectId: string;
  name: string;
  version: string;
  notes: string;
  status: 'active' | 'archived';
  isInitial: boolean;
  latestRevision: number | null;
  revisionCount: number;
  checkpointCount: number;
  exportCount: number;
  createdAt: string;
  updatedAt: string;
};

type Timeline = {
  release: ReleaseView | null;
  revisions: {
    id: string;
    revision: number;
    note: string | null;
    createdAt: string;
    document: DesignDocument;
    checkpoints: { id: string; name: string; notes: string | null; createdAt: string }[];
  }[];
  checkpoints: { id: string; name: string; revisionId: string; createdAt: string }[];
};

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: init?.body ? { 'Content-Type': 'application/json', ...init.headers } : init?.headers,
  });
  const body = (await response.json().catch(() => null)) as
    (T & { error?: { message?: string } }) | null;
  if (!response.ok) throw new Error(body?.error?.message ?? `Request failed (${response.status}).`);
  return body as T;
}

function nextVersion(version: string): string {
  const match = version.match(/^(\d+)\.(\d+)(?:\.(\d+))?$/);
  if (!match) return `${version}-next`;
  const major = Number(match[1]);
  const minor = Number(match[2]);
  return `${major}.${minor + 1}`;
}

export function ReleaseManager({
  projectId,
  initialReleases,
  currentReleaseId,
  assets,
}: {
  projectId: string;
  initialReleases: ReleaseView[];
  currentReleaseId: string;
  assets: StudioAsset[];
}) {
  const router = useRouter();
  const [releases, setReleases] = useState(initialReleases);
  const [selectedId, setSelectedId] = useState(currentReleaseId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [timeline, setTimeline] = useState<Timeline | null>(null);
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [createVersion, setCreateVersion] = useState(
    nextVersion(
      initialReleases.find((release) => release.id === currentReleaseId)?.version ?? '1.0',
    ),
  );
  const [createName, setCreateName] = useState('');
  const [createNotes, setCreateNotes] = useState('');
  const [checkpointName, setCheckpointName] = useState('');
  const [compareFrom, setCompareFrom] = useState<number | null>(null);
  const [compareTo, setCompareTo] = useState<number | null>(null);
  const [comparison, setComparison] = useState<{
    from: { revision: number };
    to: { revision: number };
    comparison: RevisionComparison;
  } | null>(null);

  const selected = releases.find((release) => release.id === selectedId) ?? releases[0];

  const loadTimeline = useCallback(async (releaseId: string) => {
    setBusy(true);
    setError(null);
    try {
      const data = await api<Timeline>(`/api/v1/releases/${releaseId}/revisions`, {
        cache: 'no-store',
      });
      setTimeline(data);
      const latest = data.revisions[0]?.revision ?? 0;
      const previous = data.revisions[1]?.revision ?? latest;
      setCompareFrom(previous);
      setCompareTo(latest);
      setComparison(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load revision history.');
    } finally {
      setBusy(false);
    }
  }, []);

  function openTimeline(releaseId: string) {
    setSelectedId(releaseId);
    setTimelineOpen(true);
    void loadTimeline(releaseId);
  }

  async function refreshReleases() {
    const data = await api<{ releases: ReleaseView[] }>(
      `/api/v1/projects/${projectId}/releases?includeArchived=true`,
      { cache: 'no-store' },
    );
    setReleases(data.releases);
  }

  async function createRelease() {
    setBusy(true);
    setError(null);
    try {
      const data = await api<{ release: ReleaseView }>(`/api/v1/projects/${projectId}/releases`, {
        method: 'POST',
        body: JSON.stringify({
          name: createName.trim() || `Release ${createVersion}`,
          version: createVersion,
          notes: createNotes,
          sourceReleaseId: selected?.id,
        }),
      });
      await refreshReleases();
      setSelectedId(data.release.id);
      setCreateVersion(nextVersion(data.release.version));
      setCreateName('');
      setCreateNotes('');
      toast.success('Release created', {
        description: `${data.release.name} · ${data.release.revisionCount} revision(s)`,
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not create the release.');
    } finally {
      setBusy(false);
    }
  }

  async function duplicateSelected() {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      const version = nextVersion(selected.version);
      const data = await api<{ release: ReleaseView }>(
        `/api/v1/releases/${selected.id}/duplicate`,
        {
          method: 'POST',
          body: JSON.stringify({ version, name: `${selected.name} ${version}` }),
        },
      );
      await refreshReleases();
      setSelectedId(data.release.id);
      toast.success('Release duplicated', {
        description: `${selected.version} was copied to ${data.release.version}. The original is unchanged.`,
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not duplicate the release.');
    } finally {
      setBusy(false);
    }
  }

  async function archiveSelected() {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/api/v1/releases/${selected.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'archived' }),
      });
      await refreshReleases();
      toast.success('Release archived', { description: `${selected.name} is now read-only.` });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not archive the release.');
    } finally {
      setBusy(false);
    }
  }

  async function createCheckpoint() {
    if (!selected || !checkpointName.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/api/v1/releases/${selected.id}/checkpoints`, {
        method: 'POST',
        body: JSON.stringify({ name: checkpointName, revision: timeline?.revisions[0]?.revision }),
      });
      setCheckpointName('');
      await loadTimeline(selected.id);
      toast.success('Checkpoint saved');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save the checkpoint.');
    } finally {
      setBusy(false);
    }
  }

  async function restore(revision: number) {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      const result = await api<{ revision: number; restoredFrom: number }>(
        `/api/v1/releases/${selected.id}/revisions/restore`,
        { method: 'POST', body: JSON.stringify({ revision }) },
      );
      await loadTimeline(selected.id);
      await refreshReleases();
      router.refresh();
      toast.success(`Restored revision ${result.restoredFrom}`, {
        description: `Saved as new revision ${result.revision}. Earlier history was kept.`,
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not restore the revision.');
    } finally {
      setBusy(false);
    }
  }

  async function compare() {
    if (!selected || compareFrom === null || compareTo === null) return;
    setBusy(true);
    setError(null);
    try {
      setComparison(
        await api(`/api/v1/releases/${selected.id}/compare?from=${compareFrom}&to=${compareTo}`, {
          cache: 'no-store',
        }),
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not compare revisions.');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    setSelectedId(currentReleaseId);
  }, [currentReleaseId]);

  return (
    <Panel>
      <PanelHeader>
        <div>
          <PanelTitle>Releases</PanelTitle>
          <PanelDescription>
            Duplicate a release for a new version, inspect immutable revisions and restore without
            deleting history.
          </PanelDescription>
        </div>
        <History aria-hidden className="size-4 text-[var(--accent)]" />
      </PanelHeader>
      <PanelBody className="space-y-4">
        {error ? (
          <p
            role="alert"
            className="border-[var(--danger)]/30 rounded border bg-[var(--danger-soft)] p-2 text-[10px] text-[var(--danger)]"
          >
            {error}
          </p>
        ) : null}
        <div className="space-y-1.5">
          {releases.map((release) => (
            <div
              key={release.id}
              className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--border)] px-2.5 py-2"
            >
              <button
                type="button"
                onClick={() => setSelectedId(release.id)}
                className="min-w-0 flex-1 text-left outline-none"
                aria-pressed={release.id === selectedId}
              >
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="truncate text-[12px] font-medium text-[var(--foreground)]">
                    {release.name}
                  </span>
                  <Badge
                    variant={release.id === currentReleaseId ? 'accent' : 'outline'}
                    className="text-[8px]"
                  >
                    {release.version}
                  </Badge>
                  {release.status === 'archived' ? (
                    <Badge variant="warning" className="text-[8px]">
                      archived
                    </Badge>
                  ) : null}
                </span>
                <span className="mt-0.5 block text-[10px] text-[var(--muted-foreground)]">
                  {release.revisionCount} revisions · {release.checkpointCount} checkpoints ·{' '}
                  {release.exportCount} exports
                  {release.latestRevision !== null ? ` · latest r${release.latestRevision}` : ''}
                </span>
              </button>
              <div className="flex items-center gap-1">
                <Button asChild variant="ghost" size="sm" className="h-6 px-2 text-[9px]">
                  <Link href={`/studio/${projectId}?release=${release.id}`}>
                    <Sparkles aria-hidden /> Open
                  </Link>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-[9px]"
                  onClick={() => openTimeline(release.id)}
                >
                  <History aria-hidden /> History
                </Button>
              </div>
            </div>
          ))}
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <div className="rounded-lg border border-[var(--border)] p-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
              New release from current
            </p>
            <div className="mt-2 space-y-1.5">
              <Input
                aria-label="New release version"
                value={createVersion}
                onChange={(event) => setCreateVersion(event.target.value)}
                placeholder="1.1"
                className="h-7 text-[10px]"
              />
              <Input
                aria-label="New release name"
                value={createName}
                onChange={(event) => setCreateName(event.target.value)}
                placeholder={`Release ${createVersion}`}
                className="h-7 text-[10px]"
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="h-7 w-full text-[10px]"
                loading={busy}
                onClick={() => void createRelease()}
              >
                <Plus aria-hidden /> Create release
              </Button>
            </div>
          </div>
          <div className="space-y-1.5 rounded-lg border border-[var(--border)] p-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
              Selected release
            </p>
            <p className="text-[11px] font-medium text-[var(--foreground)]">
              {selected?.name ?? 'Choose a release'} · {selected?.version ?? '—'}
            </p>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="h-7 w-full text-[10px]"
              loading={busy}
              onClick={() => void duplicateSelected()}
            >
              Duplicate as {selected ? nextVersion(selected.version) : 'next version'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 w-full text-[10px]"
              loading={busy}
              disabled={!selected || selected.status === 'archived'}
              onClick={() => void archiveSelected()}
            >
              <Archive aria-hidden /> Archive selected
            </Button>
          </div>
        </div>
      </PanelBody>

      <Dialog open={timelineOpen} onOpenChange={setTimelineOpen}>
        <DialogContent className="max-h-[92vh] w-[calc(100vw-2rem)] max-w-5xl overflow-y-auto p-5">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <History aria-hidden className="size-4 text-[var(--accent)]" /> Revision history
            </DialogTitle>
            <DialogDescription>
              {selected?.name} · {selected?.version}. Revisions are immutable. Restoring creates a
              new revision and keeps earlier exports identifiable.
            </DialogDescription>
          </DialogHeader>
          {error ? <p className="text-[10px] text-[var(--danger)]">{error}</p> : null}
          <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="max-h-[60vh] space-y-2 overflow-y-auto pr-1">
              {timeline?.revisions.map((revision) => (
                <div key={revision.id} className="rounded-lg border border-[var(--border)] p-2">
                  <div className="flex items-start gap-2">
                    <div className="w-16 shrink-0 overflow-hidden rounded border border-[var(--border)]">
                      <ArtboardThumbnail
                        document={revision.document}
                        index={0}
                        assets={assets}
                        maxWidth={64}
                        maxHeight={96}
                        alt={`Revision ${revision.revision} preview`}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[var(--foreground)]">
                        Revision {revision.revision}
                        {revision.revision === timeline.revisions[0]?.revision ? (
                          <Badge variant="accent" className="text-[8px]">
                            latest
                          </Badge>
                        ) : null}
                        {revision.checkpoints.map((checkpoint) => (
                          <Badge key={checkpoint.id} variant="success" className="text-[8px]">
                            {checkpoint.name}
                          </Badge>
                        ))}
                      </p>
                      <p className="truncate text-[10px] text-[var(--muted-foreground)]">
                        {revision.note ?? 'Autosave'} ·{' '}
                        {new Date(revision.createdAt).toLocaleString()}
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 px-2 text-[9px]"
                          onClick={() => void restore(revision.revision)}
                          disabled={busy}
                        >
                          <Save aria-hidden /> Restore as new
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 px-2 text-[9px]"
                          onClick={() => {
                            setCompareFrom(revision.revision);
                            setCompareTo(timeline.revisions[0]?.revision ?? revision.revision);
                          }}
                        >
                          <GitCompare aria-hidden /> Use in compare
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="space-y-3">
              <div className="rounded-lg border border-[var(--border)] p-3">
                <p className="text-[11px] font-medium text-[var(--foreground)]">Save checkpoint</p>
                <div className="mt-2 flex gap-1.5">
                  <Input
                    aria-label="Checkpoint name"
                    value={checkpointName}
                    onChange={(event) => setCheckpointName(event.target.value)}
                    placeholder="Ready for review"
                    className="h-7 text-[10px]"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="h-7 text-[10px]"
                    loading={busy}
                    onClick={() => void createCheckpoint()}
                  >
                    Save
                  </Button>
                </div>
              </div>
              <div className="rounded-lg border border-[var(--border)] p-3">
                <p className="text-[11px] font-medium text-[var(--foreground)]">
                  Compare revisions
                </p>
                <div className="mt-2 flex items-center gap-1.5 text-[10px]">
                  <select
                    aria-label="Compare from revision"
                    value={compareFrom ?? ''}
                    onChange={(event) => setCompareFrom(Number(event.target.value))}
                    className="h-7 min-w-0 flex-1 rounded border border-[var(--border)] bg-[var(--surface)] px-1"
                  >
                    {timeline?.revisions.map((revision) => (
                      <option key={revision.id} value={revision.revision}>
                        r{revision.revision}
                      </option>
                    ))}
                  </select>
                  <span>→</span>
                  <select
                    aria-label="Compare to revision"
                    value={compareTo ?? ''}
                    onChange={(event) => setCompareTo(Number(event.target.value))}
                    className="h-7 min-w-0 flex-1 rounded border border-[var(--border)] bg-[var(--surface)] px-1"
                  >
                    {timeline?.revisions.map((revision) => (
                      <option key={revision.id} value={revision.revision}>
                        r{revision.revision}
                      </option>
                    ))}
                  </select>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="h-7 text-[10px]"
                    loading={busy}
                    onClick={() => void compare()}
                  >
                    Compare
                  </Button>
                </div>
                {comparison ? (
                  <div className="mt-2 space-y-1 text-[10px]">
                    <p className="font-medium text-[var(--foreground)]">
                      r{comparison.from.revision} → r{comparison.to.revision}
                    </p>
                    <div className="flex flex-wrap gap-1">
                      <Badge variant="outline" className="text-[8px]">
                        {comparison.comparison.summary.captures} capture
                      </Badge>
                      <Badge variant="outline" className="text-[8px]">
                        {comparison.comparison.summary.styles} style
                      </Badge>
                      <Badge variant="outline" className="text-[8px]">
                        {comparison.comparison.summary.translations} translation
                      </Badge>
                      <Badge variant="outline" className="text-[8px]">
                        {comparison.comparison.summary.structure} structure
                      </Badge>
                    </div>
                    {comparison.comparison.affectedArtboards.length === 0 ? (
                      <p className="text-[var(--muted-foreground)]">No visual changes.</p>
                    ) : (
                      <ul className="space-y-0.5 text-[var(--muted-foreground)]">
                        {comparison.comparison.affectedArtboards.map((artboard) => (
                          <li key={artboard.id}>
                            {artboard.name}: {artboard.changes.join(', ')}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ) : null}
              </div>
              {timeline?.checkpoints.length ? (
                <div className="rounded-lg border border-[var(--border)] p-3 text-[10px]">
                  <p className="font-medium text-[var(--foreground)]">Checkpoint history</p>
                  <ul className="mt-1 space-y-0.5 text-[var(--muted-foreground)]">
                    {timeline.checkpoints.map((checkpoint) => (
                      <li key={checkpoint.id}>
                        {checkpoint.name} · {new Date(checkpoint.createdAt).toLocaleString()}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setTimelineOpen(false)}>
              Close
            </Button>
            {selected ? (
              <Button asChild variant="primary" size="sm">
                <Link href={`/studio/${projectId}?release=${selected.id}`}>
                  Open this release <Sparkles aria-hidden />
                </Link>
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Panel>
  );
}
