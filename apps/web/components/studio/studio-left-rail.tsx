'use client';

import { Badge, Button, Input, PanelDescription, PanelTitle, cn } from '@appora/ui';
import { getFixtureAsset } from '@appora/test-fixtures';
import {
  captureSlotsForArtboard,
  findVariant,
  missingCaptureWarnings,
  variantOverrideCount,
} from '@appora/editor-core';
import {
  getDeviceFrame,
  getDevicePreset,
  listDevicePresets,
  presetForFrame,
} from '@appora/device-library';
import type { CaptureSlot, Layer } from '@appora/design-document';
import {
  AlertTriangle,
  Box,
  Eye,
  EyeOff,
  Frame,
  Image as ImageIcon,
  Languages,
  Palette,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { captureSlotForArtboard } from '@/lib/studio/artboards';
import { useActiveVariantDocument } from '@/lib/studio/variants';
import { useState } from 'react';
import { AssetUploader, type UploadedAsset } from '@/components/workspace/asset-uploader';
import { useStudio, useStudioStore } from './studio-provider';
import { LayerList } from './layer-list';
import { ArtboardThumbnail } from './artboard-thumbnail';
import { StudioBrandPanel } from './studio-brand-panel';
import { StudioLocalizationPanel } from './studio-localization-panel';
import { StudioAiPanel } from './studio-ai-panel';
import { CaptureReplacementPanel } from './capture-replacement-panel';

const tabs = [
  { id: 'assets', label: 'Assets', icon: ImageIcon },
  { id: 'layers', label: 'Layers', icon: Box },
  { id: 'devices', label: 'Devices', icon: Frame },
  { id: 'brand', label: 'Brand', icon: Palette },
  { id: 'locales', label: 'Locale', icon: Languages },
  { id: 'ai', label: 'AI', icon: Sparkles },
] as const;

type TabId = (typeof tabs)[number]['id'];

export function StudioLeftRail() {
  const mode = useStudio((state) => state.mode);
  const project = useStudio((state) => state.project);
  const assets = useStudio((state) => state.assets);
  const document = useStudio((state) => state.document);
  const artboardIndex = useStudio((state) => state.artboardIndex);
  const setAssets = useStudio((state) => state.setAssets);
  const store = useStudioStore();
  const [tab, setTab] = useState<TabId>('layers');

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
    <aside className="relative z-40 flex h-full w-[264px] shrink-0 flex-col border-r border-[var(--border)] bg-[var(--surface)]">
      <div className="grid grid-cols-3 gap-1 border-b border-[var(--border)] p-2">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            aria-pressed={tab === item.id}
            title={item.label}
            className={cn(
              'flex min-w-0 items-center justify-center gap-1 rounded-md px-1.5 py-1.5 text-[10px] font-medium outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]',
              tab === item.id
                ? 'bg-[var(--surface-muted)] text-[var(--foreground)]'
                : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]',
            )}
          >
            <item.icon aria-hidden className="size-3 shrink-0" />
            <span className="truncate">{item.label}</span>
          </button>
        ))}
      </div>

      {tab === 'layers' ? <LayerList /> : null}
      {tab === 'devices' ? <DevicesPanel /> : null}
      {tab === 'brand' ? <StudioBrandPanel /> : null}
      {tab === 'locales' ? <StudioLocalizationPanel /> : null}
      {tab === 'ai' ? <StudioAiPanel /> : null}
      {tab === 'assets' ? (
        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto p-3">
          <PanelTitle className="text-xs">
            {mode === 'project' ? 'Project captures' : 'Demo captures'}
          </PanelTitle>
          <PanelDescription className="mt-1">
            {mode === 'project'
              ? 'Private uploads. Assigning one replaces the selected phone capture.'
              : mode === 'local'
                ? 'Captures stay in this browser and are never uploaded.'
                : 'Synthetic fixtures bundled with the renderer.'}
          </PanelDescription>

          {mode !== 'demo' && project ? (
            <div className="mt-3">
              <AssetUploader
                workspaceId={project.workspaceId}
                projectId={mode === 'project' ? project.id : undefined}
                localProjectId={mode === 'local' ? project.id : undefined}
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

          <CaptureReplacementPanel />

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
              {mode === 'project'
                ? 'Real autosave'
                : mode === 'local'
                  ? 'Local autosave'
                  : 'Demo only'}
            </p>
            <p className="mt-1 text-[10px] leading-4 text-[var(--muted-foreground)]">
              {mode === 'project'
                ? 'Edits are debounced and saved as immutable revisions. Conflicts never silently overwrite.'
                : mode === 'local'
                  ? 'Edits are stored in IndexedDB in this browser. Clearing site data removes this project.'
                  : 'This fixture editor is not persisted. Sign in to create a real project.'}
            </p>
            {mode === 'demo' ? (
              <Badge variant="warning" className="mt-2 px-1.5 py-0 text-[9px]">
                <Frame aria-hidden className="mr-1 size-2.5" /> Not persisted
              </Badge>
            ) : null}
          </div>
        </div>
      ) : null}
    </aside>
  );
}

function deviceLayers(layers: readonly Layer[]): Extract<Layer, { type: 'device' }>[] {
  const devices: Extract<Layer, { type: 'device' }>[] = [];
  const walk = (items: readonly Layer[]) => {
    for (const layer of items) {
      if (layer.type === 'device') devices.push(layer);
      if (layer.type === 'group') walk(layer.children);
    }
  };
  walk(layers);
  return devices;
}

function DevicesPanel() {
  const document = useStudio((state) => state.document);
  const artboardIndex = useStudio((state) => state.artboardIndex);
  const assets = useStudio((state) => state.assets);
  const activeVariantId = useStudio((state) => state.activeVariantId);
  const applyResponsivePreset = useStudio((state) => state.applyResponsivePreset);
  const addDeviceVariant = useStudio((state) => state.addDeviceVariant);
  const removeDeviceVariant = useStudio((state) => state.removeDeviceVariant);
  const setActiveVariant = useStudio((state) => state.setActiveVariant);
  const updateCaptureSlot = useStudio((state) => state.updateCaptureSlot);
  const addCaptureSlot = useStudio((state) => state.addCaptureSlot);
  const removeCaptureSlot = useStudio((state) => state.removeCaptureSlot);
  const assignCaptureSlot = useStudio((state) => state.assignCaptureSlot);
  const selectLayer = useStudio((state) => state.selectLayer);
  const resolved = useActiveVariantDocument();

  const artboard = document.artboards[artboardIndex];
  if (!artboard) return null;
  const preset = artboard.devicePresetId ? getDevicePreset(artboard.devicePresetId) : undefined;
  const devices = deviceLayers(artboard.layers);
  const orientation = devices[0]?.orientation ?? 'portrait';
  const slots = captureSlotsForArtboard(document, artboard);
  const warnings = missingCaptureWarnings(document).filter(
    (warning) => warning.artboardId === artboard.id,
  );
  const activeVariant = activeVariantId ? findVariant(document, activeVariantId) : undefined;

  return (
    <div className="scrollbar-thin min-h-0 flex-1 space-y-6 overflow-y-auto p-3">
      <section className="space-y-2">
        <PanelTitle className="text-xs">Master device</PanelTitle>
        <PanelDescription>
          Changing the preset reflows text, placement and backgrounds instead of stretching them.
        </PanelDescription>
        <div className="grid grid-cols-2 gap-2">
          <select
            aria-label="Artboard device preset"
            value={preset?.id ?? ''}
            onChange={(event) => {
              if (event.target.value) applyResponsivePreset(event.target.value, orientation);
            }}
            className={selectClass}
          >
            <option value="">No preset</option>
            {listDevicePresets().map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Artboard orientation"
            value={orientation}
            disabled={!preset}
            onChange={(event) => {
              if (preset) {
                applyResponsivePreset(preset.id, event.target.value as 'portrait' | 'landscape');
              }
            }}
            className={selectClass}
          >
            <option value="portrait">Portrait</option>
            <option value="landscape">Landscape</option>
          </select>
        </div>
        <p className="font-mono text-[10px] text-[var(--muted-foreground)]">
          {artboard.width} × {artboard.height}
          {preset ? ` · ${preset.storeKey}` : ''}
        </p>
      </section>

      <section className="space-y-2">
        <PanelTitle className="text-xs">Device variants</PanelTitle>
        <PanelDescription>
          Variants inherit the master design. Explicit overrides survive master edits and can be
          reset.
        </PanelDescription>
        <div className="flex flex-wrap gap-1">
          {['iphone-67', 'android-phone', 'ipad-129', 'android-tablet'].map((presetId) => {
            const item = listDevicePresets().find((candidate) => candidate.id === presetId);
            if (!item) return null;
            return (
              <Button
                key={presetId}
                variant="secondary"
                size="sm"
                className="h-6 px-2 text-[9px]"
                onClick={() => addDeviceVariant(presetId)}
              >
                <Plus aria-hidden className="size-2.5" /> {item.name}
              </Button>
            );
          })}
        </div>

        {document.variants.length > 0 ? (
          <ul className="space-y-1.5">
            {document.variants.map((variant) => {
              const variantPreset = variant.presetId
                ? getDevicePreset(variant.presetId)
                : undefined;
              const active = variant.id === activeVariantId;
              return (
                <li
                  key={variant.id}
                  className={cn(
                    'flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-[10px]',
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border)]',
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setActiveVariant(active ? null : variant.id)}
                    className="flex min-w-0 flex-1 items-center gap-1.5 text-left outline-none"
                    aria-pressed={active}
                    aria-label={`${active ? 'Hide' : 'Preview'} ${variant.name}`}
                  >
                    {active ? (
                      <EyeOff aria-hidden className="size-3 shrink-0" />
                    ) : (
                      <Eye aria-hidden className="size-3 shrink-0" />
                    )}
                    <span className="min-w-0 flex-1 truncate">{variant.name}</span>
                    <span className="shrink-0 font-mono text-[9px] text-[var(--muted-foreground)]">
                      {variantOverrideCount(variant)} overrides
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete variant ${variant.name}`}
                    onClick={() => removeDeviceVariant(variant.id)}
                    className="rounded p-0.5 text-[var(--muted-foreground)] outline-none hover:text-[var(--foreground)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
                  >
                    <Trash2 aria-hidden className="size-3" />
                  </button>
                  {variantPreset ? <span className="sr-only">{variantPreset.name}</span> : null}
                </li>
              );
            })}
          </ul>
        ) : null}

        {activeVariant && resolved ? (
          <div className="space-y-1 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-2">
            <p className="text-[10px] font-medium text-[var(--foreground)]">
              {activeVariant.name} preview
            </p>
            <div className="flex justify-center overflow-hidden rounded bg-[var(--editor-canvas)] p-1">
              <ArtboardThumbnail
                document={resolved.document}
                index={Math.min(artboardIndex, resolved.document.artboards.length - 1)}
                assets={assets}
                maxWidth={210}
                maxHeight={150}
                alt={`${activeVariant.name} preview`}
              />
            </div>
            {resolved.warnings.length > 0 ? (
              <p className="text-[9px] leading-3 text-[var(--warning)]">
                {resolved.warnings.length} text-fitting warning
                {resolved.warnings.length === 1 ? '' : 's'}
              </p>
            ) : null}
            <p className="text-[9px] leading-3 text-[var(--muted-foreground)]">
              Select a layer, then override properties in the inspector.
            </p>
          </div>
        ) : null}
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <PanelTitle className="text-xs">Capture slots</PanelTitle>
          <Button
            variant="secondary"
            size="sm"
            className="h-6 px-2 text-[9px]"
            onClick={() =>
              addCaptureSlot(artboard.id, { platform: 'ios', family: 'phone', required: true })
            }
          >
            <Plus aria-hidden className="size-2.5" /> Add
          </Button>
        </div>
        <PanelDescription>
          Semantic slots by device and locale. A missing Android or tablet capture is flagged, never
          silently replaced by an iOS capture.
        </PanelDescription>

        {warnings.map((warning) => (
          <p
            key={`${warning.code}-${warning.message}`}
            className="border-[var(--warning)]/40 flex items-start gap-1.5 rounded-md border bg-[var(--warning-soft)] p-2 text-[9px] leading-3 text-[var(--warning)]"
          >
            <AlertTriangle aria-hidden className="mt-0.5 size-2.5 shrink-0" />
            {warning.message}
          </p>
        ))}

        {slots.length === 0 ? (
          <p className="text-[10px] text-[var(--muted-foreground)]">
            No capture slots for this artboard yet.
          </p>
        ) : null}

        <div className="space-y-2">
          {slots.map((slot) => (
            <CaptureSlotRow
              key={slot.id}
              slot={slot}
              assets={assets}
              onUpdate={(patch) => updateCaptureSlot(slot.id, patch)}
              onAssign={(assetId) => assignCaptureSlot(slot.id, assetId)}
              onRemove={() => removeCaptureSlot(slot.id)}
            />
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <PanelTitle className="text-xs">Device layers</PanelTitle>
        {devices.length === 0 ? (
          <p className="text-[10px] text-[var(--muted-foreground)]">
            No device frame on this artboard.
          </p>
        ) : (
          <ul className="space-y-1">
            {devices.map((layer) => {
              const frame = getDeviceFrame(layer.deviceId, layer.deviceVersion);
              const layerPreset = layer.presetId
                ? getDevicePreset(layer.presetId)
                : frame
                  ? presetForFrame(frame.id)
                  : undefined;
              return (
                <li key={layer.id}>
                  <button
                    type="button"
                    onClick={() => selectLayer(layer.id)}
                    className="w-full rounded-md border border-[var(--border)] px-2 py-1.5 text-left text-[10px] outline-none hover:bg-[var(--surface-muted)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
                  >
                    <span className="block truncate font-medium text-[var(--foreground)]">
                      {layer.name}
                    </span>
                    <span className="block truncate text-[9px] text-[var(--muted-foreground)]">
                      {frame?.name ?? layer.deviceId} · {layerPreset?.name ?? 'custom'} ·{' '}
                      {layer.orientation}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function CaptureSlotRow({
  slot,
  assets,
  onUpdate,
  onAssign,
  onRemove,
}: {
  slot: CaptureSlot;
  assets: { id: string; originalName: string }[];
  onUpdate: (
    patch: Partial<
      Pick<CaptureSlot, 'platform' | 'family' | 'locale' | 'required' | 'semanticKey'>
    >,
  ) => void;
  onAssign: (assetId: string) => void;
  onRemove: () => void;
}) {
  return (
    <div className="space-y-1.5 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-2">
      <div className="flex items-center gap-1">
        <span className="min-w-0 flex-1 truncate text-[10px] font-medium text-[var(--foreground)]">
          {slot.name}
        </span>
        <button
          type="button"
          aria-label={`Remove capture slot ${slot.name}`}
          onClick={onRemove}
          className="rounded p-0.5 text-[var(--muted-foreground)] outline-none hover:text-[var(--foreground)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
        >
          <Trash2 aria-hidden className="size-3" />
        </button>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <select
          aria-label={`Platform for ${slot.name}`}
          value={slot.platform}
          onChange={(event) =>
            onUpdate({ platform: event.target.value as CaptureSlot['platform'] })
          }
          className={miniSelectClass}
        >
          <option value="universal">Universal</option>
          <option value="ios">iOS</option>
          <option value="android">Android</option>
        </select>
        <select
          aria-label={`Family for ${slot.name}`}
          value={slot.family ?? 'any'}
          onChange={(event) =>
            onUpdate({ family: event.target.value as NonNullable<CaptureSlot['family']> })
          }
          className={miniSelectClass}
        >
          <option value="any">Any device</option>
          <option value="phone">Phone</option>
          <option value="tablet">Tablet</option>
        </select>
      </div>
      <div className="flex items-center gap-1.5">
        <Input
          aria-label={`Locale for ${slot.name}`}
          placeholder="Locale (all)"
          value={slot.locale ?? ''}
          onChange={(event) => onUpdate({ locale: event.target.value || undefined })}
          className="h-6 min-w-0 flex-1 text-[9px]"
        />
        <label className="flex shrink-0 items-center gap-1 text-[9px] text-[var(--muted-foreground)]">
          <input
            type="checkbox"
            checked={slot.required ?? false}
            onChange={(event) => onUpdate({ required: event.target.checked })}
            className="size-3"
          />
          Required
        </label>
      </div>
      <select
        aria-label={`Capture asset for ${slot.name}`}
        value={slot.assetIds[0] ?? ''}
        onChange={(event) => {
          if (event.target.value) onAssign(event.target.value);
        }}
        className={miniSelectClass}
      >
        <option value="">Unassigned</option>
        {assets.map((asset) => (
          <option key={asset.id} value={asset.id}>
            {asset.originalName}
          </option>
        ))}
      </select>
    </div>
  );
}

const selectClass =
  'h-7 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-1.5 text-[10px] text-[var(--foreground)] outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]';

const miniSelectClass =
  'h-6 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-1 text-[9px] text-[var(--foreground)] outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]';
