import type { Metadata } from 'next';
import { Badge, Panel, PanelBody, PanelDescription, PanelHeader, PanelTitle } from '@appora/ui';
import { Image as ImageIcon } from 'lucide-react';
import { AssetUploader } from '@/components/workspace/asset-uploader';
import { DeleteAssetButton } from '@/components/workspace/delete-asset-button';
import { formatDate } from '@/lib/format';
import { requireUser } from '@/lib/server/session';
import { listWorkspaceAssets } from '@/lib/server/services/assets';
import { resolveWorkspace } from '@/lib/server/workspace';

export const metadata: Metadata = { title: 'Assets' };

export default async function AssetsPage({
  searchParams,
}: {
  searchParams: Promise<{ workspace?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const workspace = await resolveWorkspace(user.id, params.workspace);
  const assets = await listWorkspaceAssets(user.id, workspace.id);

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Badge variant="outline">Workspace</Badge>
          <h1 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-[var(--foreground)]">
            Assets
          </h1>
          <p className="mt-1.5 max-w-2xl text-[13px] leading-6 text-[var(--muted-foreground)]">
            Private captures for this workspace. Files are validated by signature and decoded
            dimensions, stored outside the public web root, and served only through authorized routes.
          </p>
        </div>
      </div>

      <div className="mt-7 grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">
        <Panel>
          <PanelHeader>
            <div>
              <PanelTitle>Upload a capture</PanelTitle>
              <PanelDescription>PNG or JPEG, up to 20MB.</PanelDescription>
            </div>
          </PanelHeader>
          <PanelBody>
            <AssetUploader workspaceId={workspace.id} label="Drop a PNG or JPEG here" />
            <div className="mt-4 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-[10px] leading-4 text-[var(--muted-foreground)]">
              EXIF metadata is removed by re-encoding. SVG is rejected. Captures referenced by a saved
              revision cannot be deleted until they are replaced in the editor.
            </div>
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader>
            <div>
              <PanelTitle>Library</PanelTitle>
              <PanelDescription>{assets.length} private assets</PanelDescription>
            </div>
            <ImageIcon aria-hidden className="size-4 text-[var(--subtle-foreground)]" />
          </PanelHeader>
          <PanelBody>
            {assets.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[var(--border-strong)] px-5 py-12 text-center">
                <ImageIcon aria-hidden className="mx-auto size-5 text-[var(--subtle-foreground)]" />
                <p className="mt-2 text-[13px] font-medium text-[var(--foreground)]">No assets yet</p>
                <p className="mx-auto mt-1 max-w-sm text-[11px] leading-5 text-[var(--muted-foreground)]">
                  Upload a capture here or create a project to receive a labelled starter capture.
                </p>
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
                      <div className="absolute right-1.5 top-1.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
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
