'use client';

import { Badge, Button, PanelDescription, PanelTitle, cn } from '@appora/ui';
import { getFixtureAsset } from '@appora/test-fixtures';
import { Box, Frame, Image as ImageIcon, Upload } from 'lucide-react';
import { captureSlotForArtboard } from '@/lib/studio/artboards';
import { useState } from 'react';
import { AssetUploader, type UploadedAsset } from '@/components/workspace/asset-uploader';
import { useStudio, useStudioStore } from './studio-provider';
import { LayerList } from './layer-list';

const tabs = [
  { id: 'assets', label: 'Assets', icon: ImageIcon },
  { id: 'layers', label: 'Layers', icon: Box },
] as const;

export function StudioLeftRail() {
  const mode = useStudio((state) => state.mode);
  const project = useStudio((state) => state.project);
  const assets = useStudio((state) => state.assets);
  const document = useStudio((state) => state.document);
  const artboardIndex = useStudio((state) => state.artboardIndex);
  const setAssets = useStudio((state) => state.setAssets);
  const store = useStudioStore();
  const [tab, setTab] = useState<'assets' | 'layers'>('layers');

  function assignCapture(asset: UploadedAsset) {
    const state = store.getState();
    const updated = [
      {
        id: asset.id,
        originalName: asset.originalName,
        width: asset.width,
        height: asset.height,
        contentUrl: asset.contentUrl,
        thumbnailUrl: asset.thumbnailUrl,
        kind: 'capture' as const,
      },
      ...state.assets.filter((item) => item.id !== asset.id),
    ];
    setAssets(updated);
    const artboard = state.document.artboards[state.artboardIndex];
    if (artboard) state.mapArtboardCapture(artboard.id, asset.id);
  }

  function mapAllCaptures() {
    const state = store.getState();
    state.mapAllArtboardCaptures(state.assets.map((asset) => asset.id));
  }

  return (
    <aside className="flex h-full w-[264px] shrink-0 flex-col border-r border-[var(--border)] bg-[var(--surface)]">
      <div className="flex gap-1 border-b border-[var(--border)] p-2">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            aria-pressed={tab === item.id}
            className={cn(
              'flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-medium outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]',
              tab === item.id
                ? 'bg-[var(--surface-muted)] text-[var(--foreground)]'
                : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]',
            )}
          >
            <item.icon aria-hidden className="size-3.5" />
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'layers' ? (
        <LayerList />
      ) : (
        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto p-3">
          <PanelTitle className="text-xs">
            {mode === 'project' ? 'Project captures' : 'Demo captures'}
          </PanelTitle>
          <PanelDescription className="mt-1">
            {mode === 'project'
              ? 'Private uploads. Assigning one replaces the selected phone capture.'
              : 'Synthetic fixtures bundled with the renderer.'}
          </PanelDescription>

          {mode === 'project' && project ? (
            <div className="mt-3">
              <AssetUploader
                workspaceId={project.workspaceId}
                projectId={project.id}
                compact
                multiple
                label="Upload captures"
                onUploaded={assignCapture}
              />
            </div>
          ) : null}

          <div className="mt-4 grid grid-cols-2 gap-2">
            {assets.map((asset) => {
              const fixtureAsset = getFixtureAsset(asset.id);
              return (
                <figure
                  key={asset.id}
                  className="overflow-hidden rounded-md border border-[var(--border)] bg-[var(--surface-muted)]"
                >
                  <img
                    src={asset.thumbnailUrl}
                    alt={asset.originalName}
                    className="aspect-square w-full object-cover"
                    loading="lazy"
                  />
                  <figcaption className="truncate px-1.5 py-1 text-[9px] text-[var(--muted-foreground)]">
                    {fixtureAsset?.description ??
                      (asset.kind === 'starter' ? 'Starter sample' : asset.originalName)}
                  </figcaption>
                </figure>
              );
            })}
          </div>

          <div className="mt-6 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
                Capture map
              </p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="h-6 px-2 text-[9px]"
                onClick={mapAllCaptures}
                disabled={assets.length === 0}
              >
                Map all
              </Button>
            </div>
            <div className="space-y-1.5">
              {document.artboards.map((artboard, index) => {
                const slot = captureSlotForArtboard(document, artboard);
                const current = slot?.assetIds[0] ?? '';
                return (
                  <label
                    key={artboard.id}
                    className="flex items-center gap-2 text-[10px] text-[var(--muted-foreground)]"
                  >
                    <span className="w-20 shrink-0 truncate">
                      {String(index + 1).padStart(2, '0')} {artboard.name}
                    </span>
                    <select
                      value={current}
                      aria-label={`Capture for ${artboard.name}`}
                      onChange={(event) => {
                        if (event.target.value) {
                          store.getState().mapArtboardCapture(artboard.id, event.target.value);
                        }
                      }}
                      className="h-7 min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-1 text-[10px] text-[var(--foreground)] outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
                    >
                      <option value="">Unassigned</option>
                      {assets.map((asset) => (
                        <option key={asset.id} value={asset.id}>
                          {getFixtureAsset(asset.id)?.description ?? asset.originalName}
                        </option>
                      ))}
                    </select>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="mt-6 space-y-2">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
              Document
            </p>
            <div className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-[11px] leading-5 text-[var(--muted-foreground)]">
              <p className="flex justify-between gap-3">
                <span>Artboards</span>
                <span className="font-mono text-[var(--foreground)]">
                  {document.artboards.length}
                </span>
              </p>
              <p className="flex justify-between gap-3">
                <span>Schema</span>
                <span className="font-mono text-[var(--foreground)]">
                  v{document.schemaVersion}
                </span>
              </p>
              <p className="flex justify-between gap-3">
                <span>Assets</span>
                <span className="font-mono text-[var(--foreground)]">{assets.length}</span>
              </p>
              <p className="flex justify-between gap-3">
                <span>Artboard</span>
                <span className="font-mono text-[var(--foreground)]">
                  {artboardIndex + 1}/{document.artboards.length}
                </span>
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-md border border-dashed border-[var(--border-strong)] p-3">
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--foreground)]">
              <Upload aria-hidden className="size-3 text-[var(--accent)]" />
              {mode === 'project' ? 'Real autosave' : 'Demo only'}
            </p>
            <p className="mt-1 text-[10px] leading-4 text-[var(--muted-foreground)]">
              {mode === 'project'
                ? 'Edits are debounced and saved as immutable revisions. Conflicts never silently overwrite.'
                : 'This fixture editor is not persisted. Sign in to create a real project.'}
            </p>
            {mode === 'demo' ? (
              <Badge variant="warning" className="mt-2 px-1.5 py-0 text-[9px]">
                <Frame aria-hidden className="mr-1 size-2.5" /> Not persisted
              </Badge>
            ) : null}
          </div>
        </div>
      )}
    </aside>
  );
}
