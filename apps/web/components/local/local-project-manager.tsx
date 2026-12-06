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
import { createId } from '@appora/design-document';
import { buildPortableBundle, parsePortableBundle, remapAssetIds } from '@appora/release-core';
import { CloudUpload, Download, ExternalLink, HardDrive, Plus, Trash2, Upload } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  blobBytes,
  bytesToBase64,
  deleteLocalProject,
  estimateLocalStorage,
  listLocalProjects,
  readLocalProject,
  writeLocalProject,
  type LocalAssetRecord,
  type LocalProjectRecord,
} from '@/lib/local/db';
import { createLocalProjectFiles } from '@/lib/local/starter';

type Workspace = { id: string; name: string; role: string };
type App = { id: string; name: string };

async function jsonApi<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: init?.body ? { 'Content-Type': 'application/json', ...init.headers } : init?.headers,
  });
  const body = (await response.json().catch(() => null)) as
    (T & { error?: { message?: string } }) | null;
  if (!response.ok) throw new Error(body?.error?.message ?? `Request failed (${response.status}).`);
  return body as T;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KiB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
}

export function LocalProjectManager() {
  const router = useRouter();
  const [projects, setProjects] = useState<LocalProjectRecord[]>([]);
  const [storage, setStorage] = useState<{ usage: number; quota: number } | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [migrating, setMigrating] = useState<LocalProjectRecord | null>(null);
  const [migrationDetail, setMigrationDetail] = useState<{
    project: LocalProjectRecord;
    assets: LocalAssetRecord[];
  } | null>(null);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [apps, setApps] = useState<App[]>([]);
  const [workspaceId, setWorkspaceId] = useState('');
  const [appId, setAppId] = useState('');
  const [deleteAfter, setDeleteAfter] = useState(true);
  const importRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    const [rows, estimate] = await Promise.all([listLocalProjects(), estimateLocalStorage()]);
    setProjects(rows);
    setStorage(estimate);
  }, []);

  useEffect(() => {
    void refresh().catch((reason) =>
      setError(reason instanceof Error ? reason.message : 'Local storage is unavailable.'),
    );
  }, [refresh]);

  async function createProject() {
    setBusy(true);
    setError(null);
    try {
      const files = await createLocalProjectFiles(name || 'Untitled local project');
      await writeLocalProject(files.project, files.assets);
      setName('');
      router.push(`/local/${files.project.id}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not create the local project.');
    } finally {
      setBusy(false);
    }
  }

  async function removeProject(project: LocalProjectRecord) {
    if (!window.confirm(`Delete “${project.name}” from this browser? This cannot be undone.`))
      return;
    await deleteLocalProject(project.id);
    await refresh();
    toast.success('Local project deleted');
  }

  async function exportBundle(project: LocalProjectRecord) {
    setBusy(true);
    setError(null);
    try {
      const loaded = await readLocalProject(project.id);
      if (!loaded) throw new Error('This local project no longer exists.');
      const bytes = buildPortableBundle({
        projectName: loaded.project.name,
        document: loaded.project.document,
        assets: await Promise.all(
          loaded.assets.map(async (asset) => ({
            id: asset.id,
            originalName: asset.originalName,
            mimeType: asset.mimeType,
            width: asset.width,
            height: asset.height,
            data: await blobBytes(asset.blob),
          })),
        ),
      });
      const blob = new Blob([bytes as BlobPart], { type: 'application/zip' });
      const url = URL.createObjectURL(blob);
      const anchor = window.document.createElement('a');
      anchor.href = url;
      anchor.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'appora-project'}.appora.zip`;
      window.document.body.append(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      toast.success('Portable bundle exported', {
        description: `${loaded.assets.length} captures · schema and integrity metadata included`,
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not export the bundle.');
    } finally {
      setBusy(false);
    }
  }

  async function importBundle(file: File) {
    setBusy(true);
    setError(null);
    try {
      const parsed = parsePortableBundle(new Uint8Array(await file.arrayBuffer()));
      const projectId = createId('loc');
      const now = new Date().toISOString();
      const mapping = new Map<string, string>();
      const assets: LocalAssetRecord[] = [];
      for (const asset of parsed.manifest.assets) {
        const bytes = parsed.assets.get(asset.id);
        if (!bytes) throw new Error(`Missing asset ${asset.originalName}.`);
        const id = createId('ast');
        mapping.set(asset.id, id);
        assets.push({
          id,
          projectId,
          originalName: asset.originalName,
          mimeType: asset.mimeType,
          width: asset.width,
          height: asset.height,
          byteSize: bytes.byteLength,
          blob: new Blob([bytes as BlobPart], { type: asset.mimeType }),
          createdAt: now,
        });
      }
      const project: LocalProjectRecord = {
        id: projectId,
        name: parsed.manifest.projectName,
        createdAt: now,
        updatedAt: now,
        releaseVersion: '1.0',
        notes: `Imported from a portable bundle on ${new Date(now).toLocaleDateString()}.`,
        document: remapAssetIds(parsed.manifest.document, mapping),
      };
      await writeLocalProject(project, assets);
      await refresh();
      toast.success('Bundle imported', {
        description: `${project.name} · ${assets.length} captures verified and stored locally`,
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The bundle could not be imported.');
    } finally {
      setBusy(false);
    }
  }

  async function openMigration(project: LocalProjectRecord) {
    setMigrating(project);
    setError(null);
    try {
      const loaded = await readLocalProject(project.id);
      if (!loaded) throw new Error('This local project no longer exists.');
      setMigrationDetail(loaded);
      const data = await jsonApi<{ workspaces: Workspace[] }>('/api/v1/workspaces');
      setWorkspaces(data.workspaces);
      const first = data.workspaces[0]?.id ?? '';
      setWorkspaceId(first);
      if (first) {
        const appsData = await jsonApi<{ apps: App[] }>(`/api/v1/apps?workspaceId=${first}`);
        setApps(appsData.apps);
        setAppId(appsData.apps[0]?.id ?? '');
      } else {
        setApps([]);
        setAppId('');
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Sign in to migrate a local project.');
    }
  }

  async function changeWorkspace(nextWorkspaceId: string) {
    setWorkspaceId(nextWorkspaceId);
    setBusy(true);
    try {
      const data = await jsonApi<{ apps: App[] }>(
        `/api/v1/apps?workspaceId=${encodeURIComponent(nextWorkspaceId)}`,
      );
      setApps(data.apps);
      setAppId(data.apps[0]?.id ?? '');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load apps.');
    } finally {
      setBusy(false);
    }
  }

  async function migrate() {
    if (!migrationDetail || !workspaceId || !appId) return;
    setBusy(true);
    setError(null);
    try {
      const result = await jsonApi<{ projectId: string; assetCount: number }>(
        '/api/v1/projects/import',
        {
          method: 'POST',
          body: JSON.stringify({
            workspaceId,
            appId,
            name: migrationDetail.project.name,
            releaseVersion: migrationDetail.project.releaseVersion,
            document: migrationDetail.project.document,
            assets: await Promise.all(
              migrationDetail.assets.map(async (asset) => ({
                id: asset.id,
                originalName: asset.originalName,
                mimeType: asset.mimeType,
                base64: bytesToBase64(await blobBytes(asset.blob)),
              })),
            ),
          }),
        },
      );
      if (deleteAfter) await deleteLocalProject(migrationDetail.project.id);
      await refresh();
      setMigrating(null);
      setMigrationDetail(null);
      toast.success('Migrated to your cloud workspace', {
        description: `${result.assetCount} captures uploaded after your confirmation.`,
      });
      router.push(`/dashboard/projects/${result.projectId}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not migrate the project.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-5 py-10 sm:px-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Badge variant="accent">Local-only mode</Badge>
          <h1 className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-[var(--foreground)]">
            Browser-only projects
          </h1>
          <p className="mt-2 max-w-2xl text-[13px] leading-6 text-[var(--muted-foreground)]">
            Create and export screenshots without an account. Documents, captures and derived
            artwork stay in this browser&apos;s IndexedDB. App shell and static asset requests may
            still occur; do not treat this as offline support.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={importRef}
            type="file"
            accept=".zip,application/zip"
            className="sr-only"
            aria-label="Import portable bundle"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void importBundle(file);
              event.target.value = '';
            }}
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            loading={busy}
            onClick={() => importRef.current?.click()}
          >
            <Upload aria-hidden /> Import bundle
          </Button>
          <Link
            href="/studio"
            className="text-[11px] text-[var(--muted-foreground)] underline-offset-2 hover:underline"
          >
            Or try the demo studio
          </Link>
        </div>
      </div>

      {error ? (
        <p
          role="alert"
          className="border-[var(--danger)]/30 mt-4 rounded-lg border bg-[var(--danger-soft)] p-3 text-[11px] text-[var(--danger)]"
        >
          {error}
        </p>
      ) : null}

      <div className="mt-7 grid gap-4 sm:grid-cols-[1.4fr_0.6fr]">
        <Panel>
          <PanelHeader>
            <div>
              <PanelTitle>New local project</PanelTitle>
              <PanelDescription>
                A starter layout is created from a browser-generated sample capture.
              </PanelDescription>
            </div>
            <HardDrive aria-hidden className="size-4 text-[var(--accent)]" />
          </PanelHeader>
          <PanelBody className="flex flex-wrap items-end gap-2">
            <label className="min-w-52 flex-1 space-y-1 text-[11px]">
              <span className="block font-medium text-[var(--foreground)]">Project name</span>
              <Input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Confidential winter launch"
              />
            </label>
            <Button
              type="button"
              variant="primary"
              size="sm"
              loading={busy}
              onClick={() => void createProject()}
            >
              <Plus aria-hidden /> Create local project
            </Button>
          </PanelBody>
        </Panel>
        <Panel>
          <PanelHeader>
            <div>
              <PanelTitle>Storage</PanelTitle>
              <PanelDescription>Browser-managed and subject to eviction.</PanelDescription>
            </div>
          </PanelHeader>
          <PanelBody className="text-[11px] text-[var(--muted-foreground)]">
            {storage ? (
              <>
                <p className="text-[18px] font-semibold text-[var(--foreground)]">
                  {formatBytes(storage.usage)}
                  <span className="text-[11px] font-normal text-[var(--muted-foreground)]">
                    {' '}
                    used of {formatBytes(storage.quota)}
                  </span>
                </p>
                <p className="mt-1 leading-5">
                  Browsers may evict local data under storage pressure. Export a portable bundle for
                  important projects.
                </p>
              </>
            ) : (
              <p>Storage estimates are unavailable in this browser.</p>
            )}
          </PanelBody>
        </Panel>
      </div>

      <Panel className="mt-5">
        <PanelHeader>
          <div>
            <PanelTitle>Local projects</PanelTitle>
            <PanelDescription>{projects.length} projects in this browser profile.</PanelDescription>
          </div>
        </PanelHeader>
        <PanelBody className="space-y-2">
          {projects.length === 0 ? (
            <p className="text-[11px] text-[var(--muted-foreground)]">
              No local projects yet. Create one above or import a portable bundle.
            </p>
          ) : (
            projects.map((project) => (
              <div
                key={project.id}
                className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--border)] px-3 py-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-medium text-[var(--foreground)]">
                    {project.name}
                  </p>
                  <p className="text-[10px] text-[var(--muted-foreground)]">
                    {project.document.artboards.length} artboards · updated{' '}
                    {new Date(project.updatedAt).toLocaleString()} · {project.notes}
                  </p>
                </div>
                <Button asChild variant="secondary" size="sm" className="h-7 px-2 text-[10px]">
                  <Link href={`/local/${project.id}`}>
                    <ExternalLink aria-hidden /> Open
                  </Link>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-[10px]"
                  onClick={() => void exportBundle(project)}
                  disabled={busy}
                >
                  <Download aria-hidden /> Bundle
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-[10px]"
                  onClick={() => void openMigration(project)}
                  disabled={busy}
                >
                  <CloudUpload aria-hidden /> Move to cloud
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Delete ${project.name}`}
                  onClick={() => void removeProject(project)}
                >
                  <Trash2 aria-hidden />
                </Button>
              </div>
            ))
          )}
        </PanelBody>
      </Panel>

      <Dialog open={Boolean(migrating)} onOpenChange={(open) => !open && setMigrating(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Move to your cloud workspace</DialogTitle>
            <DialogDescription>
              This is an explicit upload. Review what leaves this browser before continuing.
            </DialogDescription>
          </DialogHeader>
          {error ? <p className="text-[11px] text-[var(--danger)]">{error}</p> : null}
          {migrationDetail ? (
            <div className="space-y-3 text-[11px]">
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-3">
                <p className="font-medium text-[var(--foreground)]">
                  {migrationDetail.project.name}
                </p>
                <p className="mt-1 text-[var(--muted-foreground)]">
                  Uploading {migrationDetail.assets.length} captures (
                  {formatBytes(
                    migrationDetail.assets.reduce((sum, asset) => sum + asset.byteSize, 0),
                  )}
                  ) and {migrationDetail.project.document.artboards.length} artboards. Workspace and
                  app IDs, the design document and capture bytes are sent to your server.
                </p>
              </div>
              <label className="block space-y-1">
                <span className="font-medium text-[var(--foreground)]">Workspace</span>
                <select
                  aria-label="Migration workspace"
                  value={workspaceId}
                  onChange={(event) => void changeWorkspace(event.target.value)}
                  className="h-8 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-[11px]"
                >
                  <option value="">Choose a workspace</option>
                  {workspaces.map((workspace) => (
                    <option key={workspace.id} value={workspace.id}>
                      {workspace.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-[var(--foreground)]">App</span>
                <select
                  aria-label="Migration app"
                  value={appId}
                  onChange={(event) => setAppId(event.target.value)}
                  className="h-8 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-[11px]"
                >
                  <option value="">Choose an app</option>
                  {apps.map((app) => (
                    <option key={app.id} value={app.id}>
                      {app.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2 text-[10px] text-[var(--muted-foreground)]">
                <input
                  type="checkbox"
                  checked={deleteAfter}
                  onChange={(event) => setDeleteAfter(event.target.checked)}
                  className="size-3"
                />
                Delete the local copy after the upload succeeds
              </label>
            </div>
          ) : (
            <p className="text-[11px] text-[var(--muted-foreground)]">Loading local project…</p>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setMigrating(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              loading={busy}
              disabled={!migrationDetail || !workspaceId || !appId}
              onClick={() => void migrate()}
            >
              Upload and migrate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
