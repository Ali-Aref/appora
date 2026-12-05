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
import { FolderOpen, Image as ImageIcon, Search } from 'lucide-react';
import Link from 'next/link';
import { AssetMetadataEditor } from '@/components/workspace/asset-metadata-editor';
import { AssetUploader } from '@/components/workspace/asset-uploader';
import { CreateAssetFolderDialog } from '@/components/workspace/create-asset-folder-dialog';
import { DeleteAssetButton } from '@/components/workspace/delete-asset-button';
import { formatDate } from '@/lib/format';
import { requireUser } from '@/lib/server/session';
import { listAssetFolders, listWorkspaceAssets } from '@/lib/server/services/assets';
import { resolveWorkspace } from '@/lib/server/workspace';

export const metadata: Metadata = { title: 'Assets' };

export default async function AssetsPage({
  searchParams,
}: {
  searchParams: Promise<{ workspace?: string; q?: string; folder?: string; tag?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const workspace = await resolveWorkspace(user.id, params.workspace);
  const query = params.q?.trim() ?? '';
  const folderId = params.folder && params.folder !== 'none' ? params.folder : undefined;
  const [assets, folders] = await Promise.all([
    listWorkspaceAssets(user.id, workspace.id, {
      q: query,
      folderId: params.folder === 'none' ? null : folderId,
      tag: params.tag,
    }),
    listAssetFolders(user.id, workspace.id),
  ]);
  const currentFolder = folders.find((folder) => folder.id === folderId) ?? null;

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Badge variant="outline">Workspace</Badge>
          <h1 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-[var(--foreground)]">
            Assets
          </h1>
          <p className="mt-1.5 max-w-2xl text-[13px] leading-6 text-[var(--muted-foreground)]">
            Private captures, logos and icons for this workspace. PNG, JPEG and safe SVG are
            validated and rasterized; duplicate bytes are detected before a second copy is stored.
          </p>
        </div>
        <CreateAssetFolderDialog workspaceId={workspace.id} />
      </div>

      <div className="mt-7 grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">
        <div className="space-y-5">
          <Panel>
            <PanelHeader>
              <div>
                <PanelTitle>Upload</PanelTitle>
                <PanelDescription>
                  {currentFolder ? `Adding to ${currentFolder.name}` : 'Adding to Unfiled'} · up to 20MB
                </PanelDescription>
              </div>
            </PanelHeader>
            <PanelBody>
              <AssetUploader
                workspaceId={workspace.id}
                folderId={currentFolder?.id ?? null}
                label="Drop PNG, JPEG or safe SVG here"
                multiple
              />
              <div className="mt-4 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-[10px] leading-4 text-[var(--muted-foreground)]">
                EXIF metadata is removed by re-encoding. SVG scripts, event handlers and external
                references are rejected, then the artwork is rasterized to PNG. Referenced captures
                cannot be deleted until replaced in the editor.
              </div>
            </PanelBody>
          </Panel>

          <Panel>
            <PanelHeader>
              <div>
                <PanelTitle>Folders</PanelTitle>
                <PanelDescription>{folders.length} folders</PanelDescription>
              </div>
              <FolderOpen aria-hidden className="size-4 text-[var(--subtle-foreground)]" />
            </PanelHeader>
            <PanelBody className="space-y-1">
              <FolderLink
                href={`/dashboard/assets?workspace=${workspace.id}`}
                active={!folderId}
                label="All assets"
                count={folders.reduce((total, folder) => total + folder.assetCount, 0)}
              />
              <FolderLink
                href={`/dashboard/assets?workspace=${workspace.id}&folder=none`}
                active={params.folder === 'none'}
                label="Unfiled"
              />
              {folders.map((folder) => (
                <FolderLink
                  key={folder.id}
                  href={`/dashboard/assets?workspace=${workspace.id}&folder=${folder.id}`}
                  active={folderId === folder.id}
                  label={folder.name}
                  count={folder.assetCount}
                />
              ))}
            </PanelBody>
          </Panel>
        </div>

        <Panel>
          <PanelHeader className="flex-wrap gap-3">
            <div>
              <PanelTitle>Library</PanelTitle>
              <PanelDescription>
                {query ? `${assets.length} matching "${query}"` : `${assets.length} private assets`}
              </PanelDescription>
            </div>
            <form action="/dashboard/assets" className="relative">
              <input type="hidden" name="workspace" value={workspace.id} />
              {folderId ? <input type="hidden" name="folder" value={folderId} /> : null}
              <Search aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--subtle-foreground)]" />
              <input
                name="q"
                defaultValue={query}
                placeholder="Search names and tags"
                aria-label="Search assets"
                className="h-8 w-52 rounded-md border border-[var(--border)] bg-[var(--surface)] pl-8 pr-2 text-xs text-[var(--foreground)] outline-none focus-visible:border-[var(--accent)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
              />
            </form>
          </PanelHeader>
          <PanelBody>
            {assets.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[var(--border-strong)] px-5 py-12 text-center">
                <ImageIcon aria-hidden className="mx-auto size-5 text-[var(--subtle-foreground)]" />
                <p className="mt-2 text-[13px] font-medium text-[var(--foreground)]">No assets</p>
                <p className="mx-auto mt-1 max-w-sm text-[11px] leading-5 text-[var(--muted-foreground)]">
                  Upload a capture, or clear the search and folder filters.
                </p>
                {query || folderId ? (
                  <div className="mt-4">
                    <Button asChild size="sm" variant="secondary">
                      <Link href={`/dashboard/assets?workspace=${workspace.id}`}>Clear filters</Link>
                    </Button>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {assets.map((asset) => (
                  <figure
                    key={asset.id}
                    className="group overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface-muted)]"
                  >
                    <div className="relative">
                      <img
                        src={asset.thumbnailUrl}
                        alt={asset.originalName}
                        className="aspect-[9/13] w-full object-cover"
                        loading="lazy"
                      />
                      <div className="absolute right-1.5 top-1.5 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                        <DeleteAssetButton assetId={asset.id} name={asset.originalName} />
                      </div>
                    </div>
                    <figcaption className="space-y-1 p-2">
                      <div className="flex items-center gap-1.5">
                        <Badge variant={asset.kind === 'starter' ? 'warning' : 'outline'} className="px-1 py-0 text-[9px]">
                          {asset.kind === 'starter' ? 'Starter' : 'Capture'}
                        </Badge>
                        <span className="truncate text-[10px] font-medium text-[var(--foreground)]" title={asset.originalName}>
                          {asset.originalName}
                        </span>
                      </div>
                      <p className="text-[9px] text-[var(--muted-foreground)]">
                        {asset.width} × {asset.height} · {formatDate(asset.createdAt)}
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {asset.tags.length === 0 ? (
                          <span className="text-[9px] text-[var(--subtle-foreground)]">No tags</span>
                        ) : (
                          asset.tags.map((tag) => (
                            <span key={tag} className="rounded-full bg-[var(--surface)] px-1.5 py-0.5 text-[9px] text-[var(--muted-foreground)]">
                              {tag}
                            </span>
                          ))
                        )}
                      </div>
                      <AssetMetadataEditor
                        assetId={asset.id}
                        tags={asset.tags}
                        folderId={asset.folderId}
                        folders={folders.map((folder) => ({ id: folder.id, name: folder.name }))}
                      />
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}
          </PanelBody>
        </Panel>
      </div>
    </div>
  );
}

function FolderLink({
  href,
  label,
  active,
  count,
}: {
  href: string;
  label: string;
  active: boolean;
  count?: number;
}) {
  return (
    <Link
      href={href}
      className={`flex items-center justify-between rounded-md px-2 py-1.5 text-[11px] outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)] ${
        active
          ? 'bg-[var(--accent-soft)] font-medium text-[var(--accent-soft-foreground)]'
          : 'text-[var(--muted-foreground)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]'
      }`}
    >
      <span className="flex min-w-0 items-center gap-1.5">
        <FolderOpen aria-hidden className="size-3" />
        <span className="truncate">{label}</span>
      </span>
      {typeof count === 'number' ? <span className="text-[9px]">{count}</span> : null}
    </Link>
  );
}
