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
  ArrowLeft,
  ArrowRight,
  Clock3,
  FolderKanban,
  Image as ImageIcon,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Store,
} from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AssetUploader } from '@/components/workspace/asset-uploader';
import { EntityActions } from '@/components/workspace/entity-actions';
import { ExportHistory } from '@/components/workspace/export-history';
import { ReleaseManager } from '@/components/workspace/release-manager';
import { relativeTime } from '@/lib/format';
import { withPageAccess } from '@/lib/server/page-access';
import { requireUser } from '@/lib/server/session';
import { listProjectAssets } from '@/lib/server/services/assets';
import { listReleases } from '@/lib/server/services/releases';
import { getProjectDetail } from '@/lib/server/services/projects';

export const metadata: Metadata = { title: 'Project' };

export default async function ProjectDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<{ workspace?: string }>;
}) {
  const user = await requireUser();
  const { projectId } = await params;
  const query = await searchParams;
  const detail = await withPageAccess(() => getProjectDetail(user.id, projectId));
  if (query.workspace && query.workspace !== detail.project.workspaceId) notFound();
  const assets = await listProjectAssets(user.id, projectId);
  const releases = await listReleases(user.id, projectId, { includeArchived: true });
  const starter = assets.find((asset) => asset.kind === 'starter');

  return (
    <div>
      <Link
        href={`/dashboard/projects?workspace=${detail.project.workspaceId}`}
        className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
      >
        <ArrowLeft aria-hidden className="size-3" /> All projects
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="accent">{detail.app.name}</Badge>
            <Badge variant="outline">{detail.release?.name ?? 'Initial release'}</Badge>
            <Badge variant="outline">Revision {detail.revision?.revision ?? 0}</Badge>
          </div>
          <h1 className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-[var(--foreground)]">
            {detail.project.name}
          </h1>
          <p className="mt-1.5 text-[12px] text-[var(--muted-foreground)]">
            1290 × 2796 phone artboard · autosaved{' '}
            {detail.revision ? relativeTime(detail.revision.createdAt) : 'not yet'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="primary" size="sm">
            <Link href={`/studio/${detail.project.id}`}>
              <Sparkles aria-hidden /> Open studio
            </Link>
          </Button>
          <Button asChild variant="secondary" size="sm">
            <Link href={`/dashboard/publishing?project=${detail.project.id}`}>
              <Store aria-hidden /> Publish
            </Link>
          </Button>
          <EntityActions
            kind="project"
            id={detail.project.id}
            name={detail.project.name}
            onDeletedRedirect="/dashboard/projects"
          />
        </div>
      </div>

      <div className="mt-7 grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <Panel>
          <PanelHeader>
            <div>
              <PanelTitle>Design status</PanelTitle>
              <PanelDescription>
                The starter layout and every autosave are stored as immutable revisions.
              </PanelDescription>
            </div>
            <ShieldCheck aria-hidden className="size-4 text-[var(--success)]" />
          </PanelHeader>
          <PanelBody>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                {
                  label: 'Starter layout',
                  body: 'Headline, background, phone frame and capture slot',
                  icon: Smartphone,
                },
                {
                  label: 'Autosave',
                  body: 'Debounced saves with revision conflict handling',
                  icon: Clock3,
                },
              ].map((item) => (
                <div key={item.label} className="rounded-lg border border-[var(--border)] p-3">
                  <item.icon aria-hidden className="size-4 text-[var(--accent)]" />
                  <p className="mt-2 text-[12px] font-medium text-[var(--foreground)]">
                    {item.label}
                  </p>
                  <p className="mt-0.5 text-[10px] leading-4 text-[var(--muted-foreground)]">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-3">
              <p className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--foreground)]">
                <FolderKanban aria-hidden className="size-3 text-[var(--accent)]" /> App
                relationship
              </p>
              <p className="mt-1 text-[10px] leading-4 text-[var(--muted-foreground)]">
                This project belongs to <strong>{detail.app.name}</strong> in the same private
                workspace. Deleting the app removes its projects; assets remain in the workspace
                asset library.
              </p>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button asChild variant="secondary" size="sm">
                <Link href={`/studio/${detail.project.id}`}>
                  Edit capture and headline <ArrowRight aria-hidden />
                </Link>
              </Button>
              <Button asChild variant="ghost" size="sm">
                <Link href={`/dashboard/apps/${detail.app.id}`}>View app</Link>
              </Button>
            </div>
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader>
            <div>
              <PanelTitle>Captures</PanelTitle>
              <PanelDescription>{assets.length} private assets for this project.</PanelDescription>
            </div>
            <ImageIcon aria-hidden className="size-4 text-[var(--subtle-foreground)]" />
          </PanelHeader>
          <PanelBody className="space-y-4">
            {assets.length > 0 ? (
              <div className="grid grid-cols-3 gap-2">
                {assets.slice(0, 6).map((asset) => (
                  <figure
                    key={asset.id}
                    className="overflow-hidden rounded-md border border-[var(--border)] bg-[var(--surface-muted)]"
                  >
                    <img
                      src={asset.thumbnailUrl}
                      alt={asset.originalName}
                      className="aspect-[9/16] w-full object-cover"
                      loading="lazy"
                    />
                    <figcaption className="truncate px-1.5 py-1 text-[9px] text-[var(--muted-foreground)]">
                      {asset.kind === 'starter' ? 'Starter sample' : asset.originalName}
                    </figcaption>
                  </figure>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-[var(--muted-foreground)]">No captures yet.</p>
            )}
            <AssetUploader
              workspaceId={detail.project.workspaceId}
              projectId={detail.project.id}
              label="Upload a capture"
            />
            {starter ? (
              <p className="text-[10px] leading-4 text-[var(--muted-foreground)]">
                The starter sample is clearly labelled demo content. Replace it in the studio to
                preserve an authentic app capture.
              </p>
            ) : null}
          </PanelBody>
        </Panel>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <ReleaseManager
          projectId={detail.project.id}
          currentReleaseId={detail.release?.id ?? ''}
          initialReleases={releases.map((release) => ({
            id: release.id,
            projectId: release.projectId,
            name: release.name,
            version: release.version,
            notes: release.notes,
            status: release.status,
            isInitial: release.isInitial,
            latestRevision: release.latestRevision,
            revisionCount: release.revisionCount,
            checkpointCount: release.checkpointCount,
            exportCount: release.exportCount,
            createdAt: release.createdAt.toISOString(),
            updatedAt: release.updatedAt.toISOString(),
          }))}
          assets={assets.map((asset) => ({
            id: asset.id,
            originalName: asset.originalName,
            width: asset.width,
            height: asset.height,
            contentUrl: asset.contentUrl,
            thumbnailUrl: asset.thumbnailUrl,
            kind: asset.kind,
          }))}
        />
        <ExportHistory projectId={detail.project.id} />
      </div>
    </div>
  );
}
