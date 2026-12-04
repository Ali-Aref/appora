'use client';

import {
  Badge,
  Field,
  Input,
  Label,
  PanelDescription,
  PanelTitle,
  Textarea,
  cn,
} from '@appora/ui';
import type { Layer, TextLayer } from '@appora/design-document';
import type { RenderWarning } from '@appora/renderer';
import { getFixtureAsset } from '@appora/test-fixtures';
import { AlertTriangle, Frame, Image as ImageIcon, Square, Type } from 'lucide-react';
import { useStudio } from './studio-provider';
import { layerBounds } from '@/lib/studio/bounds';

const typeLabels: Record<Layer['type'], string> = {
  text: 'Text layer',
  shape: 'Shape layer',
  image: 'Image layer',
  device: 'Device layer',
  group: 'Group',
};

const typeIcons = {
  text: Type,
  shape: Square,
  image: ImageIcon,
  device: Frame,
  group: Frame,
} as const;

export function StudioInspector({ warnings }: { warnings: RenderWarning[] }) {
  const document = useStudio((state) => state.document);
  const artboardIndex = useStudio((state) => state.artboardIndex);
  const selectedLayerId = useStudio((state) => state.selectedLayerId);
  const execute = useStudio((state) => state.execute);
  const assets = useStudio((state) => state.assets);

  const artboard = document.artboards[artboardIndex];
  const layer = selectedLayerId
    ? artboard?.layers.find((candidate) => candidate.id === selectedLayerId) ?? null
    : null;

  return (
    <aside className="flex h-full w-[304px] shrink-0 flex-col border-l border-[var(--border)] bg-[var(--surface)]">
      <div className="border-b border-[var(--border)] px-4 py-3">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
            Inspector
          </p>
          <Badge variant="outline">S01 subset</Badge>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4 scrollbar-thin">
        {!layer ? (
          <div className="space-y-3 py-8 text-center">
            <Frame aria-hidden className="mx-auto size-5 text-[var(--subtle-foreground)]" />
            <PanelTitle className="text-xs">Nothing selected</PanelTitle>
            <PanelDescription>
              Select a layer on the canvas or in the layer tree to edit its properties.
            </PanelDescription>
          </div>
        ) : (
          <div className="space-y-6">
            <div>
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 grid size-7 place-items-center rounded-md bg-[var(--accent-soft)] text-[var(--accent-soft-foreground)]">
                  {(() => {
                    const Icon = typeIcons[layer.type];
                    return <Icon aria-hidden className="size-3.5" />;
                  })()}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-[var(--foreground)]">
                    {layer.name}
                  </p>
                  <p className="text-[10px] text-[var(--muted-foreground)]">
                    {typeLabels[layer.type]} · {layer.id}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    execute({
                      type: 'layer.visibility.set',
                      layerId: layer.id,
                      visible: !layer.visible,
                    })
                  }
                  className="flex-1 rounded-md border border-[var(--border)] px-2 py-1 text-[11px] text-[var(--muted-foreground)] outline-none hover:bg-[var(--surface-muted)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
                >
                  {layer.visible ? 'Visible' : 'Hidden'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    execute({ type: 'layer.locked.set', layerId: layer.id, locked: !layer.locked })
                  }
                  className="flex-1 rounded-md border border-[var(--border)] px-2 py-1 text-[11px] text-[var(--muted-foreground)] outline-none hover:bg-[var(--surface-muted)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
                >
                  {layer.locked ? 'Locked' : 'Unlocked'}
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <SectionLabel>Position & size</SectionLabel>
              <div className="grid grid-cols-2 gap-2">
                <NumberField
                  label="X"
                  value={layer.transform.x}
                  onChange={(x) =>
                    execute({ type: 'layer.transform.set', layerId: layer.id, patch: { x } })
                  }
                />
                <NumberField
                  label="Y"
                  value={layer.transform.y}
                  onChange={(y) =>
                    execute({ type: 'layer.transform.set', layerId: layer.id, patch: { y } })
                  }
                />
                <NumberField
                  label="Rotation"
                  value={layer.transform.rotation}
                  step={1}
                  onChange={(rotation) =>
                    execute({
                      type: 'layer.transform.set',
                      layerId: layer.id,
                      patch: { rotation },
                    })
                  }
                />
                <div className="space-y-1.5">
                  <Label className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]">
                    Size
                  </Label>
                  <div className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-[7px] font-mono text-[11px] text-[var(--muted-foreground)]">
                    {Math.round(layerBounds(layer).width)} × {Math.round(layerBounds(layer).height)}
                  </div>
                </div>
              </div>
            </div>

            {layer.type === 'text' ? (
              <TextInspector layer={layer} onChange={(patch) => execute({ type: 'text.style.set', layerId: layer.id, patch })} onText={(text) => execute({ type: 'text.set', layerId: layer.id, text })} />
            ) : null}

            {layer.type === 'device' ? (
              <div className="space-y-3">
                <SectionLabel>Device</SectionLabel>
                <Field label="Frame" htmlFor="inspector-device">
                  <Input id="inspector-device" value={layer.deviceId} readOnly className="font-mono text-xs" />
                </Field>
                <div className="grid grid-cols-2 gap-2">
                  <NumberField
                    label="Width"
                    value={layer.width}
                    min={80}
                    onChange={(width) =>
                      execute({ type: 'device.width.set', layerId: layer.id, width })
                    }
                  />
                  <Field label="Orientation" htmlFor="inspector-orientation">
                    <Input id="inspector-orientation" value={layer.orientation} readOnly />
                  </Field>
                </div>
                <Field label="Capture" htmlFor="inspector-capture" hint="Synthetic fixture captures.">
                  <select
                    id="inspector-capture"
                    value={layer.captureAssetId}
                    onChange={(event) => {
                      const assetId = event.target.value;
                      execute({ type: 'device.capture.set', layerId: layer.id, assetId });
                      const slot = document.captureSlots.find(
                        (candidate) => candidate.deviceId === layer.deviceId,
                      );
                      if (slot) execute({ type: 'captureSlot.asset.set', slotId: slot.id, assetId });
                    }}
                    className="h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--foreground)] outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
                  >
                    {assets.map((asset) => (
                      <option key={asset.id} value={asset.id}>
                        {getFixtureAsset(asset.id)?.description ?? asset.originalName}
                      </option>
                    ))}
                    {!assets.some((asset) => asset.id === layer.captureAssetId) ? (
                      <option value={layer.captureAssetId}>{layer.captureAssetId}</option>
                    ) : null}
                  </select>
                </Field>
                <p className="text-[10px] leading-4 text-[var(--muted-foreground)]">
                  Capture fit: {layer.fit}. Frame version: {layer.deviceVersion}. Device masks are drawn as
                  vector paths in the shared renderer.
                </p>
              </div>
            ) : null}

            {layer.type === 'image' ? (
              <div className="space-y-3">
                <SectionLabel>Image</SectionLabel>
                <Field label="Asset" htmlFor="inspector-image-asset">
                  <select
                    id="inspector-image-asset"
                    value={layer.assetId}
                    onChange={(event) =>
                      execute({
                        type: 'image.asset.set',
                        layerId: layer.id,
                        assetId: event.target.value,
                      })
                    }
                    className="h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--foreground)] outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
                  >
                    {assets.map((asset) => (
                      <option key={asset.id} value={asset.id}>
                        {getFixtureAsset(asset.id)?.description ?? asset.originalName}
                      </option>
                    ))}
                  </select>
                </Field>
                <p className="text-[10px] leading-4 text-[var(--muted-foreground)]">
                  Fit: {layer.fit} · Mask: {layer.mask} · Radius: {layer.radius}px
                </p>
              </div>
            ) : null}

            {layer.type === 'shape' ? (
              <div className="space-y-3">
                <SectionLabel>Shape</SectionLabel>
                <p className="text-[11px] leading-5 text-[var(--muted-foreground)]">
                  {layer.shape === 'ellipse' ? 'Ellipse' : 'Rectangle'} · radius {layer.radius}px
                  <br />
                  Fill: {layer.fill.type}
                </p>
              </div>
            ) : null}

            {layer.type === 'group' ? (
              <div className="space-y-3">
                <SectionLabel>Group</SectionLabel>
                <p className="text-[11px] leading-5 text-[var(--muted-foreground)]">
                  {layer.children.length} child layer{layer.children.length === 1 ? '' : 's'} ·{' '}
                  {layer.clip ? 'clipped' : 'unclipped'}
                </p>
              </div>
            ) : null}
          </div>
        )}

        {warnings.length > 0 ? (
          <div className="mt-6 rounded-lg border border-[var(--warning)]/30 bg-[var(--warning-soft)] p-3">
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--warning)]">
              <AlertTriangle aria-hidden className="size-3.5" /> Render warnings
            </p>
            <ul className="mt-2 space-y-1.5">
              {warnings.map((warning, index) => (
                <li key={`${warning.code}-${index}`} className="text-[10px] leading-4 text-[var(--muted-foreground)]">
                  {warning.message}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </aside>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
      {children}
    </p>
  );
}

function NumberField({
  label,
  value,
  onChange,
  step = 1,
  min,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  step?: number;
  min?: number;
}) {
  return (
    <Field label={label} htmlFor={`inspector-${label.toLowerCase()}`}>
      <Input
        id={`inspector-${label.toLowerCase()}`}
        type="number"
        step={step}
        min={min}
        value={Number.isInteger(value) ? value : Number(value.toFixed(2))}
        onChange={(event) => {
          const next = event.target.valueAsNumber;
          if (Number.isFinite(next)) onChange(next);
        }}
        className="h-8 font-mono text-[11px] tabular-nums"
      />
    </Field>
  );
}

function TextInspector({
  layer,
  onChange,
  onText,
}: {
  layer: TextLayer;
  onChange: (patch: Partial<TextLayer>) => void;
  onText: (text: string) => void;
}) {
  return (
    <div className="space-y-3">
      <SectionLabel>Typography</SectionLabel>
      <Field label="Content" htmlFor="inspector-text">
        <Textarea
          id="inspector-text"
          value={layer.text}
          onChange={(event) => onText(event.target.value)}
          rows={3}
          className="min-h-20 text-xs leading-5"
        />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Size" htmlFor="inspector-size">
          <Input
            id="inspector-size"
            type="number"
            min={8}
            max={512}
            value={layer.fontSize}
            onChange={(event) => {
              const value = event.target.valueAsNumber;
              if (Number.isFinite(value) && value >= 8) onChange({ fontSize: value });
            }}
            className="h-8 font-mono text-[11px]"
          />
        </Field>
        <Field label="Weight" htmlFor="inspector-weight">
          <select
            id="inspector-weight"
            value={layer.fontWeight}
            onChange={(event) => onChange({ fontWeight: Number(event.target.value) })}
            className="h-8 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--foreground)] outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
          >
            {[400, 500, 600, 700].map((weight) => (
              <option key={weight} value={weight}>
                {weight}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Line height" htmlFor="inspector-line-height">
          <Input
            id="inspector-line-height"
            type="number"
            step={0.05}
            min={0.8}
            value={layer.lineHeight}
            onChange={(event) => {
              const value = event.target.valueAsNumber;
              if (Number.isFinite(value) && value >= 0.8) onChange({ lineHeight: value });
            }}
            className="h-8 font-mono text-[11px]"
          />
        </Field>
        <Field label="Align" htmlFor="inspector-align">
          <select
            id="inspector-align"
            value={layer.align}
            onChange={(event) => onChange({ align: event.target.value as TextLayer['align'] })}
            className="h-8 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--foreground)] outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
          >
            {['start', 'center', 'end', 'left', 'right'].map((align) => (
              <option key={align} value={align}>
                {align}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Direction" htmlFor="inspector-direction">
        <select
          id="inspector-direction"
          value={layer.direction}
          onChange={(event) => onChange({ direction: event.target.value as TextLayer['direction'] })}
          className="h-8 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--foreground)] outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
        >
          {['auto', 'ltr', 'rtl'].map((direction) => (
            <option key={direction} value={direction}>
              {direction}
            </option>
          ))}
        </select>
      </Field>
      <div className="grid grid-cols-[1fr_auto] items-end gap-2">
        <Field label="Color" htmlFor="inspector-color">
          <Input
            id="inspector-color"
            value={layer.color}
            onChange={(event) => onChange({ color: event.target.value })}
            className="h-8 font-mono text-[11px]"
          />
        </Field>
        <input
          type="color"
          aria-label="Pick text color"
          value={/^#[0-9a-fA-F]{6}$/.test(layer.color) ? layer.color : '#ffffff'}
          onChange={(event) => onChange({ color: event.target.value })}
          className={cn(
            'mb-0.5 size-8 cursor-pointer rounded-md border border-[var(--border)] bg-transparent p-0.5',
          )}
        />
      </div>
    </div>
  );
}
