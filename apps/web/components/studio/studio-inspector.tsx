'use client';

import { Badge, Button, Field, Input, PanelDescription, PanelTitle, Textarea } from '@appora/ui';
import {
  createId,
  findLayer,
  type CalloutLayer,
  type DeviceLayer,
  type IconName,
  type ImageLayer,
  type Layer,
  type Paint,
  type ShapeLayer,
  type TextLayer,
} from '@appora/design-document';
import type { RenderWarning } from '@appora/renderer';
import {
  checkCaptureAspect,
  deviceFrameStyleLabel,
  getDeviceFrame,
  getDevicePreset,
  listDeviceFrames,
  listDevicePresets,
  presetForFrame,
} from '@appora/device-library';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalDistributeCenter,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalDistributeCenter,
  AlertTriangle,
  Frame,
  Image as ImageIcon,
  Layers3,
  Lock,
  LockOpen,
  ScanEye,
  Square,
  Type,
} from 'lucide-react';
import { useStudio } from './studio-provider';
import { layerBounds } from '@/lib/studio/bounds';
import { useActiveVariantDocument } from '@/lib/studio/variants';
import { ColorSwatch, PaintEditor } from './paint-editor';

const typeLabels: Record<Layer['type'], string> = {
  text: 'Text layer',
  shape: 'Shape layer',
  image: 'Image layer',
  device: 'Device layer',
  callout: 'Feature callout',
  group: 'Group',
};

const typeIcons = {
  text: Type,
  shape: Square,
  image: ImageIcon,
  device: Frame,
  callout: ScanEye,
  group: Layers3,
} as const;

const icons: IconName[] = [
  'sparkles',
  'star',
  'heart',
  'bolt',
  'check',
  'play',
  'arrow-right',
  'shield',
  'rocket',
  'plus',
  'circle',
  'square',
];

const fontFamilies = ['Inter', 'Noto Sans Arabic', 'system-ui', 'Georgia'];

export function StudioInspector({ warnings }: { warnings: RenderWarning[] }) {
  const designDocument = useStudio((state) => state.document);
  const artboardIndex = useStudio((state) => state.artboardIndex);
  const selectedLayerIds = useStudio((state) => state.selectedLayerIds);
  const selectedLayerId = useStudio((state) => state.selectedLayerId);
  const execute = useStudio((state) => state.execute);
  const assets = useStudio((state) => state.assets);
  const alignSelected = useStudio((state) => state.alignSelected);
  const distributeSelected = useStudio((state) => state.distributeSelected);
  const applyBulkOpacity = useStudio((state) => state.applyBulkOpacity);
  const applyBulkFill = useStudio((state) => state.applyBulkFill);
  const applyBulkTextColor = useStudio((state) => state.applyBulkTextColor);
  const renameLayer = useStudio((state) => state.renameLayer);
  const activeVariantId = useStudio((state) => state.activeVariantId);

  const artboard = designDocument.artboards[artboardIndex];
  const layer = selectedLayerId ? (findLayer(designDocument, selectedLayerId) ?? null) : null;
  const multi = selectedLayerIds.length > 1;
  const selectedLayers = selectedLayerIds
    .map((id) => findLayer(designDocument, id))
    .filter((item): item is Layer => Boolean(item));
  const selectedShapes = selectedLayers.filter((item) => item.type === 'shape');
  const selectedTexts = selectedLayers.filter((item) => item.type === 'text');
  const firstShape = selectedShapes[0];
  const firstText = selectedTexts[0];

  return (
    <aside className="flex h-full w-[320px] shrink-0 flex-col border-l border-[var(--border)] bg-[var(--surface)]">
      <div className="border-b border-[var(--border)] px-4 py-3">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
            Inspector
          </p>
          <Badge variant="outline">
            {multi ? `${selectedLayerIds.length} selected` : 'Sprint 08'}
          </Badge>
        </div>
      </div>

      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto p-4">
        {multi ? (
          <div className="space-y-5">
            <div>
              <PanelTitle className="text-sm">Multiple layers</PanelTitle>
              <PanelDescription className="mt-1">
                Move on canvas, align to the artboard, or distribute spacing. One drag is one undo
                transaction.
              </PanelDescription>
            </div>
            <div className="space-y-2">
              <SectionLabel>Align</SectionLabel>
              <div className="grid grid-cols-3 gap-1.5">
                <IconButton label="Align left" onClick={() => alignSelected('left')}>
                  <AlignStartVertical aria-hidden />
                </IconButton>
                <IconButton label="Align horizontal center" onClick={() => alignSelected('center')}>
                  <AlignCenterVertical aria-hidden />
                </IconButton>
                <IconButton label="Align right" onClick={() => alignSelected('right')}>
                  <AlignEndVertical aria-hidden />
                </IconButton>
                <IconButton label="Align top" onClick={() => alignSelected('top')}>
                  <AlignStartHorizontal aria-hidden />
                </IconButton>
                <IconButton label="Align vertical middle" onClick={() => alignSelected('middle')}>
                  <AlignCenterHorizontal aria-hidden />
                </IconButton>
                <IconButton label="Align bottom" onClick={() => alignSelected('bottom')}>
                  <AlignEndHorizontal aria-hidden />
                </IconButton>
              </div>
              <SectionLabel>Distribute</SectionLabel>
              <div className="grid grid-cols-2 gap-1.5">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => distributeSelected('horizontal')}
                >
                  <AlignHorizontalDistributeCenter aria-hidden /> Horizontal
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => distributeSelected('vertical')}
                >
                  <AlignVerticalDistributeCenter aria-hidden /> Vertical
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <SectionLabel>Bulk style</SectionLabel>
              <div className="grid grid-cols-2 gap-2">
                <NumberField
                  id="bulk-opacity"
                  label="Opacity %"
                  value={Math.round((selectedLayers[0]?.opacity ?? 1) * 100)}
                  min={0}
                  onChange={(value) => applyBulkOpacity(Math.max(0, Math.min(1, value / 100)))}
                />
                {firstText ? (
                  <div className="grid grid-cols-[1fr_auto] items-end gap-2">
                    <Field label="Text color" htmlFor="bulk-text-color">
                      <Input
                        id="bulk-text-color"
                        value={firstText.color}
                        onChange={(event) => applyBulkTextColor(event.target.value)}
                        className="h-8 font-mono text-[11px]"
                      />
                    </Field>
                    <ColorSwatch
                      value={firstText.color}
                      onChange={(color) => applyBulkTextColor(color)}
                    />
                  </div>
                ) : null}
              </div>
              {firstShape ? (
                <PaintEditor
                  label={`Fill ${selectedShapes.length} shape${selectedShapes.length === 1 ? '' : 's'}`}
                  value={firstShape.fill}
                  onChange={applyBulkFill}
                />
              ) : null}
            </div>
            <div className="space-y-1">
              <SectionLabel>Selection</SectionLabel>
              {selectedLayerIds.map((id) => {
                const item = findLayer(designDocument, id);
                return item ? (
                  <p key={id} className="truncate text-[11px] text-[var(--muted-foreground)]">
                    {item.name}
                  </p>
                ) : null;
              })}
            </div>
          </div>
        ) : !layer ? (
          <div className="space-y-5">
            <div className="space-y-3 py-6 text-center">
              <Frame aria-hidden className="mx-auto size-5 text-[var(--subtle-foreground)]" />
              <PanelTitle className="text-xs">Artboard</PanelTitle>
              <PanelDescription>
                Select a layer to edit it, or adjust the artboard background here.
              </PanelDescription>
            </div>
            {artboard ? (
              <div className="space-y-3">
                <SectionLabel>Artboard</SectionLabel>
                <p className="font-mono text-[11px] text-[var(--muted-foreground)]">
                  {artboard.width} × {artboard.height}
                </p>
                {artboard.background.type === 'solid' ? (
                  <div className="grid grid-cols-[1fr_auto] items-end gap-2">
                    <Field label="Background" htmlFor="inspector-artboard-bg">
                      <Input
                        id="inspector-artboard-bg"
                        value={artboard.background.color}
                        onChange={(event) =>
                          execute({
                            type: 'artboard.background.set',
                            artboardId: artboard.id,
                            color: event.target.value,
                          })
                        }
                        className="h-8 font-mono text-[11px]"
                      />
                    </Field>
                    <ColorSwatch
                      value={artboard.background.color}
                      onChange={(color) =>
                        execute({
                          type: 'artboard.background.set',
                          artboardId: artboard.id,
                          color,
                        })
                      }
                    />
                  </div>
                ) : (
                  <p className="text-[11px] text-[var(--muted-foreground)]">
                    Gradient background · {artboard.background.type}
                  </p>
                )}
              </div>
            ) : null}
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
                <div className="min-w-0 flex-1">
                  <input
                    value={layer.name}
                    aria-label="Layer name"
                    onChange={(event) => renameLayer(layer.id, event.target.value)}
                    className="w-full truncate rounded border border-transparent bg-transparent text-[13px] font-semibold text-[var(--foreground)] outline-none hover:border-[var(--border)] focus:border-[var(--accent)] focus:bg-[var(--surface)]"
                  />
                  <p className="truncate text-[10px] text-[var(--muted-foreground)]">
                    {typeLabels[layer.type]}
                    {layer.type === 'shape' ? ` · ${layer.shape}` : ''} · {layer.id}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  className="flex-1"
                  onClick={() =>
                    execute({
                      type: 'layer.visibility.set',
                      layerId: layer.id,
                      visible: !layer.visible,
                    })
                  }
                >
                  {layer.visible ? 'Visible' : 'Hidden'}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  className="flex-1"
                  onClick={() =>
                    execute({ type: 'layer.locked.set', layerId: layer.id, locked: !layer.locked })
                  }
                >
                  {layer.locked ? (
                    <>
                      <Lock aria-hidden /> Locked
                    </>
                  ) : (
                    <>
                      <LockOpen aria-hidden /> Unlocked
                    </>
                  )}
                </Button>
              </div>
            </div>

            <TransformFields layer={layer} />

            {layer.type === 'text' ? <TextInspector layer={layer} /> : null}
            {layer.type === 'shape' ? <ShapeInspector layer={layer} /> : null}
            {layer.type === 'image' ? <ImageInspector layer={layer} assets={assets} /> : null}
            {layer.type === 'device' ? <DeviceInspector layer={layer} assets={assets} /> : null}
            {layer.type === 'callout' ? <CalloutInspector layer={layer} /> : null}
            {layer.type === 'group' ? (
              <div className="space-y-3">
                <SectionLabel>Group</SectionLabel>
                <p className="text-[11px] leading-5 text-[var(--muted-foreground)]">
                  {layer.children.length} child layer{layer.children.length === 1 ? '' : 's'} ·{' '}
                  {layer.clip ? 'clipped' : 'unclipped'}
                </p>
                <label className="flex items-center justify-between gap-2 text-[11px] text-[var(--muted-foreground)]">
                  Clip children
                  <input
                    type="checkbox"
                    checked={layer.clip}
                    onChange={(event) =>
                      execute({
                        type: 'group.clip.set',
                        layerId: layer.id,
                        clip: event.target.checked,
                      })
                    }
                    className="size-3.5"
                  />
                </label>
              </div>
            ) : null}
            <LayoutInspector layer={layer} />
            {activeVariantId ? (
              <VariantOverrideInspector layer={layer} variantId={activeVariantId} />
            ) : null}
          </div>
        )}

        {warnings.length > 0 ? (
          <div className="border-[var(--warning)]/30 mt-6 rounded-lg border bg-[var(--warning-soft)] p-3">
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--warning)]">
              <AlertTriangle aria-hidden className="size-3.5" /> Render warnings
            </p>
            <ul className="mt-2 space-y-1.5">
              {warnings.map((warning, index) => (
                <li
                  key={`${warning.code}-${index}`}
                  className="text-[10px] leading-4 text-[var(--muted-foreground)]"
                >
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

function TransformFields({ layer }: { layer: Layer }) {
  const execute = useStudio((state) => state.execute);
  const bounds = layerBounds(layer);
  const device = layer.type === 'device';

  return (
    <div className="space-y-3">
      <SectionLabel>Position & size</SectionLabel>
      <div className="grid grid-cols-2 gap-2">
        <NumberField
          id="inspector-x"
          label="X"
          value={layer.transform.x}
          onChange={(x) =>
            execute({ type: 'layer.transform.set', layerId: layer.id, patch: { x } })
          }
        />
        <NumberField
          id="inspector-y"
          label="Y"
          value={layer.transform.y}
          onChange={(y) =>
            execute({ type: 'layer.transform.set', layerId: layer.id, patch: { y } })
          }
        />
        <NumberField
          id="inspector-width"
          label="W"
          value={Math.round(bounds.width)}
          min={1}
          onChange={(width) => execute({ type: 'layer.size.set', layerId: layer.id, width })}
        />
        <NumberField
          id="inspector-height"
          label="H"
          value={Math.round(bounds.height)}
          min={1}
          disabled={device}
          onChange={(height) => execute({ type: 'layer.size.set', layerId: layer.id, height })}
        />
        <NumberField
          id="inspector-rotation"
          label="Rotation"
          value={layer.transform.rotation}
          step={1}
          onChange={(rotation) =>
            execute({ type: 'layer.transform.set', layerId: layer.id, patch: { rotation } })
          }
        />
        <NumberField
          id="inspector-opacity"
          label="Opacity"
          value={Math.round(layer.opacity * 100)}
          min={0}
          step={1}
          onChange={(opacity) =>
            execute({
              type: 'layer.opacity.set',
              layerId: layer.id,
              opacity: Math.max(0, Math.min(1, opacity / 100)),
            })
          }
        />
      </div>
    </div>
  );
}

function TextInspector({ layer }: { layer: TextLayer }) {
  const execute = useStudio((state) => state.execute);
  const patch = (values: Partial<TextLayer>) =>
    execute({ type: 'text.style.set', layerId: layer.id, patch: values });

  return (
    <div className="space-y-3">
      <SectionLabel>Typography</SectionLabel>
      <Field label="Content" htmlFor="inspector-text">
        <Textarea
          id="inspector-text"
          value={layer.text}
          onChange={(event) =>
            execute({ type: 'text.set', layerId: layer.id, text: event.target.value })
          }
          rows={3}
          className="min-h-20 text-xs leading-5"
        />
      </Field>
      <Field label="Stable string ID" htmlFor="inspector-string-id">
        <Input
          id="inspector-string-id"
          value={layer.stringId ?? ''}
          placeholder="e.g. onboarding-headline"
          onChange={(event) => patch({ stringId: event.target.value.trim() || undefined })}
          className="h-8 font-mono text-[10px]"
        />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Family" htmlFor="inspector-font-family">
          <select
            id="inspector-font-family"
            value={layer.fontFamily}
            onChange={(event) => patch({ fontFamily: event.target.value })}
            className={selectClass}
          >
            {[...new Set([...fontFamilies, layer.fontFamily])].map((family) => (
              <option key={family} value={family}>
                {family}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Weight" htmlFor="inspector-weight">
          <select
            id="inspector-weight"
            value={layer.fontWeight}
            onChange={(event) => patch({ fontWeight: Number(event.target.value) })}
            className={selectClass}
          >
            {[400, 500, 600, 700, 800].map((weight) => (
              <option key={weight} value={weight}>
                {weight}
              </option>
            ))}
          </select>
        </Field>
        <NumberField
          id="inspector-size"
          label="Size"
          value={layer.fontSize}
          min={4}
          onChange={(fontSize) => patch({ fontSize })}
        />
        <NumberField
          id="inspector-line-height"
          label="Line height"
          value={layer.lineHeight}
          step={0.05}
          min={0.5}
          onChange={(lineHeight) => patch({ lineHeight })}
        />
        <NumberField
          id="inspector-letter-spacing"
          label="Letter spacing"
          value={layer.letterSpacing}
          step={0.5}
          onChange={(letterSpacing) => patch({ letterSpacing })}
        />
        <NumberField
          id="inspector-padding"
          label="Padding"
          value={layer.padding}
          min={0}
          onChange={(padding) => patch({ padding })}
        />
        <Field label="Align" htmlFor="inspector-align">
          <select
            id="inspector-align"
            value={layer.align}
            onChange={(event) => patch({ align: event.target.value as TextLayer['align'] })}
            className={selectClass}
          >
            {['start', 'center', 'end', 'left', 'right'].map((align) => (
              <option key={align} value={align}>
                {align}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Direction" htmlFor="inspector-direction">
          <select
            id="inspector-direction"
            value={layer.direction}
            onChange={(event) => patch({ direction: event.target.value as TextLayer['direction'] })}
            className={selectClass}
          >
            {['auto', 'ltr', 'rtl'].map((direction) => (
              <option key={direction} value={direction}>
                {direction}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Overflow" htmlFor="inspector-overflow">
          <select
            id="inspector-overflow"
            value={layer.overflow}
            onChange={(event) => patch({ overflow: event.target.value as TextLayer['overflow'] })}
            className={selectClass}
          >
            <option value="visible">Visible</option>
            <option value="clip">Clip</option>
          </select>
        </Field>
        <NumberField
          id="inspector-max-lines"
          label="Max lines"
          value={layer.maxLines ?? 0}
          min={0}
          onChange={(value) => patch({ maxLines: value > 0 ? value : undefined })}
        />
      </div>
      <div className="grid grid-cols-[1fr_auto] items-end gap-2">
        <Field label="Color" htmlFor="inspector-color">
          <Input
            id="inspector-color"
            value={layer.color}
            onChange={(event) => patch({ color: event.target.value })}
            className="h-8 font-mono text-[11px]"
          />
        </Field>
        <ColorSwatch value={layer.color} onChange={(color) => patch({ color })} />
      </div>
      <p className="text-[10px] leading-4 text-[var(--muted-foreground)]">
        Bounded wrapping uses the layer width; set H above to clip overflow.
      </p>
    </div>
  );
}

function ShapeInspector({ layer }: { layer: ShapeLayer }) {
  const execute = useStudio((state) => state.execute);
  const patch = (values: Partial<ShapeLayer>) =>
    execute({ type: 'shape.style.set', layerId: layer.id, patch: values });
  const isLine = layer.shape === 'line' || layer.shape === 'arrow';

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <SectionLabel>Shape</SectionLabel>
        <Field label="Kind" htmlFor="inspector-shape-kind">
          <select
            id="inspector-shape-kind"
            value={layer.shape}
            onChange={(event) => patch({ shape: event.target.value as ShapeLayer['shape'] })}
            className={selectClass}
          >
            <option value="rect">Rectangle</option>
            <option value="ellipse">Ellipse</option>
            <option value="line">Line</option>
            <option value="arrow">Arrow</option>
            <option value="icon">Icon</option>
          </select>
        </Field>
        {layer.shape === 'icon' ? (
          <Field label="Icon" htmlFor="inspector-icon">
            <select
              id="inspector-icon"
              value={layer.icon ?? 'sparkles'}
              onChange={(event) => patch({ icon: event.target.value as IconName })}
              className={selectClass}
            >
              {icons.map((icon) => (
                <option key={icon} value={icon}>
                  {icon}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
        {!isLine && layer.shape !== 'icon' ? (
          <NumberField
            id="inspector-radius"
            label="Corner radius"
            value={layer.radius}
            min={0}
            onChange={(radius) => patch({ radius })}
          />
        ) : null}
      </div>

      {!isLine ? (
        <PaintEditor
          value={layer.fill}
          onChange={(fill: Paint) => execute({ type: 'shape.fill.set', layerId: layer.id, fill })}
        />
      ) : null}

      <div className="space-y-2">
        <SectionLabel>Border</SectionLabel>
        <label className="flex items-center gap-2 text-[11px] text-[var(--muted-foreground)]">
          <input
            type="checkbox"
            checked={Boolean(layer.stroke)}
            onChange={(event) =>
              patch({
                stroke: event.target.checked ? { color: '#FFFFFF', width: 4 } : undefined,
              })
            }
            className="size-3.5"
          />
          Enable border
        </label>
        {layer.stroke ? (
          <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
            <Field label="Color" htmlFor="inspector-stroke-color">
              <Input
                id="inspector-stroke-color"
                value={layer.stroke.color}
                onChange={(event) =>
                  patch({ stroke: { ...layer.stroke!, color: event.target.value } })
                }
                className="h-8 font-mono text-[11px]"
              />
            </Field>
            <NumberField
              id="inspector-stroke-width"
              label="Width"
              value={layer.stroke.width}
              min={1}
              onChange={(width) => patch({ stroke: { ...layer.stroke!, width } })}
            />
            <ColorSwatch
              value={layer.stroke.color}
              onChange={(color) => patch({ stroke: { ...layer.stroke!, color } })}
            />
          </div>
        ) : null}
      </div>

      <div className="space-y-2">
        <SectionLabel>Shadow</SectionLabel>
        <label className="flex items-center gap-2 text-[11px] text-[var(--muted-foreground)]">
          <input
            type="checkbox"
            checked={Boolean(layer.shadow)}
            onChange={(event) =>
              patch({
                shadow: event.target.checked
                  ? { color: 'rgba(2,6,23,0.45)', blur: 32, offsetX: 0, offsetY: 12 }
                  : undefined,
              })
            }
            className="size-3.5"
          />
          Enable shadow
        </label>
        {layer.shadow ? (
          <div className="grid grid-cols-2 gap-2">
            <Field label="Color" htmlFor="inspector-shadow-color" className="col-span-2">
              <Input
                id="inspector-shadow-color"
                value={layer.shadow.color}
                onChange={(event) =>
                  patch({ shadow: { ...layer.shadow!, color: event.target.value } })
                }
                className="h-8 font-mono text-[11px]"
              />
            </Field>
            <NumberField
              id="inspector-shadow-blur"
              label="Blur"
              value={layer.shadow.blur}
              min={0}
              onChange={(blur) => patch({ shadow: { ...layer.shadow!, blur } })}
            />
            <NumberField
              id="inspector-shadow-x"
              label="Offset X"
              value={layer.shadow.offsetX}
              onChange={(offsetX) => patch({ shadow: { ...layer.shadow!, offsetX } })}
            />
            <NumberField
              id="inspector-shadow-y"
              label="Offset Y"
              value={layer.shadow.offsetY}
              onChange={(offsetY) => patch({ shadow: { ...layer.shadow!, offsetY } })}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}

function ImageInspector({
  layer,
  assets,
}: {
  layer: ImageLayer;
  assets: { id: string; originalName: string }[];
}) {
  const execute = useStudio((state) => state.execute);
  const patch = (values: Partial<ImageLayer>) =>
    execute({ type: 'image.style.set', layerId: layer.id, patch: values });
  const crop = layer.crop ?? { x: 0, y: 0, width: 1, height: 1 };

  return (
    <div className="space-y-3">
      <SectionLabel>Image</SectionLabel>
      <Field label="Asset" htmlFor="inspector-image-asset">
        <select
          id="inspector-image-asset"
          value={layer.assetId}
          onChange={(event) => patch({ assetId: event.target.value })}
          className={selectClass}
        >
          {assets.map((asset) => (
            <option key={asset.id} value={asset.id}>
              {asset.originalName}
            </option>
          ))}
          {!assets.some((asset) => asset.id === layer.assetId) ? (
            <option value={layer.assetId}>{layer.assetId}</option>
          ) : null}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Fit" htmlFor="inspector-image-fit">
          <select
            id="inspector-image-fit"
            value={layer.fit}
            onChange={(event) => patch({ fit: event.target.value as ImageLayer['fit'] })}
            className={selectClass}
          >
            <option value="cover">Cover</option>
            <option value="contain">Contain</option>
            <option value="fill">Fill</option>
          </select>
        </Field>
        <Field label="Mask" htmlFor="inspector-image-mask">
          <select
            id="inspector-image-mask"
            value={layer.mask}
            onChange={(event) => patch({ mask: event.target.value as ImageLayer['mask'] })}
            className={selectClass}
          >
            <option value="none">None</option>
            <option value="rounded">Rounded</option>
            <option value="circle">Circle</option>
          </select>
        </Field>
        <NumberField
          id="inspector-image-radius"
          label="Radius"
          value={layer.radius}
          min={0}
          onChange={(radius) => patch({ radius })}
        />
      </div>
      <div className="space-y-2">
        <SectionLabel>Crop · normalised</SectionLabel>
        <div className="grid grid-cols-4 gap-1.5">
          <NumberField
            id="inspector-crop-x"
            label="X"
            value={crop.x}
            step={0.01}
            min={0}
            onChange={(x) => patch({ crop: { ...crop, x: clamp01(x) } })}
          />
          <NumberField
            id="inspector-crop-y"
            label="Y"
            value={crop.y}
            step={0.01}
            min={0}
            onChange={(y) => patch({ crop: { ...crop, y: clamp01(y) } })}
          />
          <NumberField
            id="inspector-crop-width"
            label="W"
            value={crop.width}
            step={0.01}
            min={0.01}
            onChange={(width) =>
              patch({ crop: { ...crop, width: clamp01(Math.max(0.01, width)) } })
            }
          />
          <NumberField
            id="inspector-crop-height"
            label="H"
            value={crop.height}
            step={0.01}
            min={0.01}
            onChange={(height) =>
              patch({ crop: { ...crop, height: clamp01(Math.max(0.01, height)) } })
            }
          />
        </div>
        <Button
          variant="secondary"
          size="sm"
          className="w-full"
          onClick={() => patch({ crop: undefined })}
        >
          Reset crop
        </Button>
      </div>
      <FiltersFields filters={layer.filters} onChange={(filters) => patch({ filters })} />
      <CalloutCreator layer={layer} />
    </div>
  );
}

function DeviceInspector({
  layer,
  assets,
}: {
  layer: DeviceLayer;
  assets: { id: string; originalName: string; width: number; height: number }[];
}) {
  const execute = useStudio((state) => state.execute);
  const assignDeviceFrame = useStudio((state) => state.assignDeviceFrame);
  const style = (values: Partial<DeviceLayer>) =>
    execute({ type: 'device.style.set', layerId: layer.id, patch: values });

  const frame = getDeviceFrame(layer.deviceId, layer.deviceVersion);
  const preset = layer.presetId
    ? getDevicePreset(layer.presetId)
    : frame
      ? presetForFrame(frame.id)
      : undefined;
  const capture = assets.find((asset) => asset.id === layer.captureAssetId);
  const aspect =
    capture && capture.width > 0 && capture.height > 0
      ? checkCaptureAspect(layer.deviceId, layer.orientation, capture.width, capture.height)
      : null;
  const frames = listDeviceFrames();
  const presets = listDevicePresets();

  return (
    <div className="space-y-3">
      <SectionLabel>Device</SectionLabel>
      <Field label="Frame" htmlFor="inspector-device">
        <select
          id="inspector-device"
          value={layer.deviceId}
          onChange={(event) => assignDeviceFrame(layer.id, event.target.value, layer.presetId)}
          className={selectClass}
        >
          {(['ios', 'android'] as const).map((platform) => (
            <optgroup key={platform} label={platform === 'ios' ? 'iPhone & iPad' : 'Android'}>
              {frames
                .filter((item) => item.platform === platform)
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} · {deviceFrameStyleLabel(item.style)}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </Field>
      <Field label="Store preset" htmlFor="inspector-device-preset">
        <select
          id="inspector-device-preset"
          value={preset?.id ?? ''}
          onChange={(event) => {
            const next = getDevicePreset(event.target.value);
            if (next) assignDeviceFrame(layer.id, next.frameId, next.id);
          }}
          className={selectClass}
        >
          <option value="">Custom frame</option>
          {presets.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name} · {item.capture.width}×{item.capture.height}
            </option>
          ))}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <NumberField
          id="inspector-device-width"
          label="Width"
          value={layer.width}
          min={80}
          onChange={(width) => execute({ type: 'device.width.set', layerId: layer.id, width })}
        />
        <Field label="Orientation" htmlFor="inspector-orientation">
          <select
            id="inspector-orientation"
            value={layer.orientation}
            onChange={(event) =>
              style({ orientation: event.target.value as DeviceLayer['orientation'] })
            }
            className={selectClass}
          >
            <option value="portrait">Portrait</option>
            <option value="landscape">Landscape</option>
          </select>
        </Field>
        <Field label="Capture fit" htmlFor="inspector-device-fit">
          <select
            id="inspector-device-fit"
            value={layer.fit}
            onChange={(event) => style({ fit: event.target.value as DeviceLayer['fit'] })}
            className={selectClass}
          >
            <option value="cover">Cover</option>
            <option value="contain">Contain</option>
            <option value="fill">Fill</option>
          </select>
        </Field>
        <Field label="Frame color" htmlFor="inspector-frame-color">
          <Input
            id="inspector-frame-color"
            value={layer.frameColor ?? ''}
            placeholder="Default"
            onChange={(event) => style({ frameColor: event.target.value || undefined })}
            className="h-8 font-mono text-[11px]"
          />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-[11px] text-[var(--muted-foreground)]">
        <input
          type="checkbox"
          checked={layer.showShadow}
          onChange={(event) => style({ showShadow: event.target.checked })}
          className="size-3.5"
        />
        Frame shadow
      </label>
      <Field label="Capture" htmlFor="inspector-capture" hint="Replacing preserves frame geometry.">
        <select
          id="inspector-capture"
          value={layer.captureAssetId}
          onChange={(event) => {
            execute({ type: 'device.capture.set', layerId: layer.id, assetId: event.target.value });
          }}
          className={selectClass}
        >
          {assets.map((asset) => (
            <option key={asset.id} value={asset.id}>
              {asset.originalName}
            </option>
          ))}
          {!assets.some((asset) => asset.id === layer.captureAssetId) ? (
            <option value={layer.captureAssetId}>{layer.captureAssetId}</option>
          ) : null}
        </select>
      </Field>
      {aspect && !aspect.ok ? (
        <p className="border-[var(--warning)]/40 flex items-start gap-1.5 rounded-md border bg-[var(--warning-soft)] p-2 text-[10px] leading-4 text-[var(--warning)]">
          <AlertTriangle aria-hidden className="mt-0.5 size-3 shrink-0" />
          {aspect.message}
        </p>
      ) : null}
      {frame ? (
        <p className="text-[10px] leading-4 text-[var(--muted-foreground)]">
          {frame.licensing.license} · {deviceFrameStyleLabel(frame.style)} · v{frame.version}
          {preset ? ` · ${preset.storeKey}` : ''}
        </p>
      ) : null}
      <FiltersFields filters={layer.filters} onChange={(filters) => style({ filters })} />
      <PerspectiveFields
        perspective={layer.perspective}
        onChange={(perspective) => style({ perspective })}
      />
      <CalloutCreator layer={layer} />
    </div>
  );
}

const DEFAULT_FILTERS: NonNullable<ImageLayer['filters']> = {
  brightness: 1,
  contrast: 1,
  saturate: 1,
  blur: 0,
  grayscale: 0,
  sepia: 0,
  hueRotate: 0,
};

function FiltersFields({
  filters,
  onChange,
}: {
  filters: ImageLayer['filters'];
  onChange: (filters: ImageLayer['filters']) => void;
}) {
  const value = filters ?? DEFAULT_FILTERS;
  const update = (patch: Partial<typeof DEFAULT_FILTERS>) => onChange({ ...value, ...patch });
  return (
    <div className="space-y-2">
      <SectionLabel>Image filters</SectionLabel>
      <div className="grid grid-cols-2 gap-2">
        <NumberField
          id="inspector-filter-brightness"
          label="Brightness"
          value={value.brightness}
          step={0.05}
          min={0}
          onChange={(brightness) => update({ brightness })}
        />
        <NumberField
          id="inspector-filter-contrast"
          label="Contrast"
          value={value.contrast}
          step={0.05}
          min={0}
          onChange={(contrast) => update({ contrast })}
        />
        <NumberField
          id="inspector-filter-saturate"
          label="Saturation"
          value={value.saturate}
          step={0.05}
          min={0}
          onChange={(saturate) => update({ saturate })}
        />
        <NumberField
          id="inspector-filter-blur"
          label="Blur"
          value={value.blur}
          step={0.5}
          min={0}
          onChange={(blur) => update({ blur })}
        />
        <NumberField
          id="inspector-filter-gray"
          label="Grayscale"
          value={value.grayscale}
          step={0.05}
          min={0}
          onChange={(grayscale) => update({ grayscale: clamp01(grayscale) })}
        />
        <NumberField
          id="inspector-filter-sepia"
          label="Sepia"
          value={value.sepia}
          step={0.05}
          min={0}
          onChange={(sepia) => update({ sepia: clamp01(sepia) })}
        />
        <NumberField
          id="inspector-filter-hue"
          label="Hue °"
          value={value.hueRotate}
          step={1}
          onChange={(hueRotate) => update({ hueRotate: Math.max(-360, Math.min(360, hueRotate)) })}
        />
      </div>
      <Button
        size="sm"
        variant="secondary"
        className="w-full"
        onClick={() => onChange(undefined)}
        disabled={!filters}
      >
        Reset filters
      </Button>
    </div>
  );
}

function PerspectiveFields({
  perspective,
  onChange,
}: {
  perspective: DeviceLayer['perspective'];
  onChange: (perspective: DeviceLayer['perspective']) => void;
}) {
  const value = perspective ?? { rotateX: 0, rotateY: 0, rotateZ: 0, depth: 900 };
  const update = (patch: Partial<typeof value>) => onChange({ ...value, ...patch });
  return (
    <div className="space-y-2">
      <SectionLabel>Perspective mockup</SectionLabel>
      <div className="grid grid-cols-2 gap-2">
        <NumberField
          id="inspector-perspective-x"
          label="Rotate X"
          value={value.rotateX}
          min={-60}
          onChange={(rotateX) => update({ rotateX: Math.max(-60, Math.min(60, rotateX)) })}
        />
        <NumberField
          id="inspector-perspective-y"
          label="Rotate Y"
          value={value.rotateY}
          min={-60}
          onChange={(rotateY) => update({ rotateY: Math.max(-60, Math.min(60, rotateY)) })}
        />
        <NumberField
          id="inspector-perspective-z"
          label="Rotate Z"
          value={value.rotateZ}
          min={-45}
          onChange={(rotateZ) => update({ rotateZ: Math.max(-45, Math.min(45, rotateZ)) })}
        />
        <NumberField
          id="inspector-perspective-depth"
          label="Depth"
          value={value.depth}
          min={100}
          onChange={(depth) => update({ depth: Math.max(100, Math.min(4000, depth)) })}
        />
      </div>
      <Button
        size="sm"
        variant="secondary"
        className="w-full"
        onClick={() => onChange(undefined)}
        disabled={!perspective}
      >
        Reset perspective
      </Button>
      <p className="text-[9px] leading-4 text-[var(--muted-foreground)]">
        Pseudo-3D is an affine approximation shared by browser previews and worker exports.
      </p>
    </div>
  );
}

function CalloutCreator({ layer }: { layer: ImageLayer | DeviceLayer }) {
  const addLayer = useStudio((state) => state.addLayer);
  const artboard = useStudio((state) => state.document.artboards[state.artboardIndex]);

  function add() {
    if (!artboard) return;
    const size = Math.min(360, Math.max(160, Math.round(artboard.width * 0.32)));
    const callout: CalloutLayer = {
      id: createId('layer'),
      name: 'Feature callout',
      type: 'callout',
      visible: true,
      locked: false,
      opacity: 1,
      panorama: false,
      transform: {
        x: Math.max(16, Math.min(artboard.width - size - 16, layer.transform.x + size * 0.7)),
        y: Math.max(16, Math.min(artboard.height - size - 16, layer.transform.y + size * 0.9)),
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
      },
      width: size,
      height: size,
      zoom: 2.4,
      shape: 'circle',
      cornerRadius: 24,
      borderColor: '#FFFFFF',
      borderWidth: 8,
      showConnector: true,
      connectorColor: '#FFFFFF',
      label: 'Detail',
      provenance: { source: 'user', generatedAt: new Date().toISOString() },
    };
    addLayer(callout, 'Feature callout');
  }

  return (
    <div className="space-y-1.5">
      <Button size="sm" variant="secondary" className="w-full" onClick={add}>
        <ScanEye aria-hidden /> Add zoom callout
      </Button>
      <p className="text-[9px] leading-4 text-[var(--muted-foreground)]">
        Uses this capture as the source. Reuses the same asset and stays editable.
      </p>
    </div>
  );
}

function CalloutInspector({ layer }: { layer: CalloutLayer }) {
  const execute = useStudio((state) => state.execute);
  const document = useStudio((state) => state.document);
  const artboardIndex = useStudio((state) => state.artboardIndex);
  const artboard = document.artboards[artboardIndex];
  const patch = (values: Partial<CalloutLayer>) =>
    execute({ type: 'callout.style.set', layerId: layer.id, patch: values });
  const sources = (artboard?.layers ?? []).filter(
    (entry): entry is ImageLayer | DeviceLayer => entry.type === 'image' || entry.type === 'device',
  );

  return (
    <div className="space-y-3">
      <SectionLabel>Feature callout</SectionLabel>
      <Field label="Source capture" htmlFor="inspector-callout-source">
        <select
          id="inspector-callout-source"
          value={layer.sourceLayerId ?? ''}
          onChange={(event) => patch({ sourceLayerId: event.target.value || undefined })}
          className={selectClass}
        >
          <option value="">Use explicit asset</option>
          {sources.map((source) => (
            <option key={source.id} value={source.id}>
              {source.name}
            </option>
          ))}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <NumberField
          id="inspector-callout-zoom"
          label="Zoom"
          value={layer.zoom}
          step={0.1}
          min={1}
          onChange={(zoom) => patch({ zoom: Math.max(1, Math.min(12, zoom)) })}
        />
        <NumberField
          id="inspector-callout-border"
          label="Border"
          value={layer.borderWidth}
          min={0}
          onChange={(borderWidth) => patch({ borderWidth })}
        />
        <Field label="Shape" htmlFor="inspector-callout-shape">
          <select
            id="inspector-callout-shape"
            value={layer.shape}
            onChange={(event) => patch({ shape: event.target.value as CalloutLayer['shape'] })}
            className={selectClass}
          >
            <option value="circle">Circle</option>
            <option value="rounded">Rounded</option>
            <option value="rect">Rectangle</option>
          </select>
        </Field>
        <Field label="Border color" htmlFor="inspector-callout-color">
          <Input
            id="inspector-callout-color"
            value={layer.borderColor}
            onChange={(event) => patch({ borderColor: event.target.value })}
            className="h-8 font-mono text-[11px]"
          />
        </Field>
      </div>
      <Field label="Label" htmlFor="inspector-callout-label">
        <Input
          id="inspector-callout-label"
          value={layer.label ?? ''}
          onChange={(event) => patch({ label: event.target.value || undefined })}
          className="h-8 text-[11px]"
        />
      </Field>
      <label className="flex items-center gap-2 text-[11px] text-[var(--muted-foreground)]">
        <input
          type="checkbox"
          checked={layer.showConnector}
          onChange={(event) => patch({ showConnector: event.target.checked })}
          className="size-3.5"
        />
        Show connector line
      </label>
    </div>
  );
}

function LayoutInspector({ layer }: { layer: Layer }) {
  const setLayerLayout = useStudio((state) => state.setLayerLayout);
  const execute = useStudio((state) => state.execute);
  const layout = layer.layout ?? {};
  const update = (patch: Parameters<typeof setLayerLayout>[1]) => setLayerLayout(layer.id, patch);

  const optionalNumber = (
    id: string,
    label: string,
    value: number | undefined,
    key: 'minWidth' | 'maxWidth' | 'minHeight' | 'maxHeight',
  ) => (
    <Field label={label} htmlFor={id}>
      <Input
        id={id}
        type="number"
        min={1}
        placeholder="auto"
        value={value ?? ''}
        onChange={(event) => {
          const next = event.target.valueAsNumber;
          update({ [key]: Number.isFinite(next) && next > 0 ? next : undefined });
        }}
        className="h-8 font-mono text-[11px] tabular-nums"
      />
    </Field>
  );

  return (
    <div className="space-y-3">
      <SectionLabel>Responsive layout</SectionLabel>
      <p className="text-[10px] leading-4 text-[var(--muted-foreground)]">
        Applied when this artboard is adapted to another device preset. Anchors preserve edges;
        relative sizes scale with the artboard instead of stretching artwork.
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Horizontal anchor" htmlFor="inspector-layout-h">
          <select
            id="inspector-layout-h"
            value={layout.horizontal ?? 'left'}
            onChange={(event) =>
              update({ horizontal: event.target.value as NonNullable<typeof layout.horizontal> })
            }
            className={selectClass}
          >
            <option value="left">Left</option>
            <option value="right">Right</option>
            <option value="center">Center</option>
            <option value="stretch">Stretch</option>
          </select>
        </Field>
        <Field label="Vertical anchor" htmlFor="inspector-layout-v">
          <select
            id="inspector-layout-v"
            value={layout.vertical ?? 'top'}
            onChange={(event) =>
              update({ vertical: event.target.value as NonNullable<typeof layout.vertical> })
            }
            className={selectClass}
          >
            <option value="top">Top</option>
            <option value="bottom">Bottom</option>
            <option value="center">Center</option>
            <option value="stretch">Stretch</option>
          </select>
        </Field>
        <Field label="Width mode" htmlFor="inspector-layout-width">
          <select
            id="inspector-layout-width"
            value={layout.width ?? 'fixed'}
            onChange={(event) =>
              update({ width: event.target.value as NonNullable<typeof layout.width> })
            }
            className={selectClass}
          >
            <option value="fixed">Fixed</option>
            <option value="relative">Relative</option>
          </select>
        </Field>
        <Field label="Height mode" htmlFor="inspector-layout-height">
          <select
            id="inspector-layout-height"
            value={layout.height ?? 'fixed'}
            onChange={(event) =>
              update({ height: event.target.value as NonNullable<typeof layout.height> })
            }
            className={selectClass}
          >
            <option value="fixed">Fixed</option>
            <option value="relative">Relative</option>
          </select>
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {optionalNumber('inspector-layout-min-w', 'Min width', layout.minWidth, 'minWidth')}
        {optionalNumber('inspector-layout-max-w', 'Max width', layout.maxWidth, 'maxWidth')}
        {optionalNumber('inspector-layout-min-h', 'Min height', layout.minHeight, 'minHeight')}
        {optionalNumber('inspector-layout-max-h', 'Max height', layout.maxHeight, 'maxHeight')}
      </div>
      {layer.type === 'text' ? (
        <div className="grid grid-cols-2 gap-2">
          <Field label="Text fitting" htmlFor="inspector-text-fit">
            <select
              id="inspector-text-fit"
              value={layer.autoFit ?? 'none'}
              onChange={(event) =>
                execute({
                  type: 'text.style.set',
                  layerId: layer.id,
                  patch: { autoFit: event.target.value as 'none' | 'shrink' },
                })
              }
              className={selectClass}
            >
              <option value="none">Wrap</option>
              <option value="shrink">Shrink to fit</option>
            </select>
          </Field>
          <NumberField
            id="inspector-text-min-font"
            label="Min font size"
            value={layer.minFontSize ?? 16}
            min={4}
            onChange={(minFontSize) =>
              execute({ type: 'text.style.set', layerId: layer.id, patch: { minFontSize } })
            }
          />
        </div>
      ) : null}
    </div>
  );
}

function VariantOverrideInspector({ layer, variantId }: { layer: Layer; variantId: string }) {
  const document = useStudio((state) => state.document);
  const setVariantOverride = useStudio((state) => state.setVariantOverride);
  const resetVariantOverride = useStudio((state) => state.resetVariantOverride);
  const resolved = useActiveVariantDocument();
  const variant = document.variants.find((item) => item.id === variantId);
  const inherited = resolved ? findLayer(resolved.document, layer.id) : undefined;
  const patch = variant?.layerPatches.find((entry) => entry.layerId === layer.id)?.patch ?? {};

  if (!variant || !inherited) return null;

  const inheritedNumber = (property: 'x' | 'y' | 'width' | 'fontSize'): number | undefined => {
    if (property === 'x' || property === 'y') return inherited.transform[property];
    if (property === 'width')
      return inherited.type === 'device' || inherited.type === 'text'
        ? inherited.width
        : 'width' in inherited
          ? inherited.width
          : undefined;
    if (property === 'fontSize' && inherited.type === 'text') return inherited.fontSize;
    return undefined;
  };

  const rows: { property: string; label: string; kind: 'number' | 'color' }[] = [
    { property: 'x', label: 'X', kind: 'number' },
    { property: 'y', label: 'Y', kind: 'number' },
    { property: 'width', label: 'Width', kind: 'number' },
  ];
  if (layer.type === 'text') {
    rows.push({ property: 'fontSize', label: 'Font size', kind: 'number' });
    rows.push({ property: 'color', label: 'Text color', kind: 'color' });
  }

  return (
    <div className="border-[var(--accent)]/40 bg-[var(--accent-soft)]/40 space-y-3 rounded-lg border p-3">
      <SectionLabel>Variant override · {variant.name}</SectionLabel>
      <p className="text-[10px] leading-4 text-[var(--muted-foreground)]">
        Values are inherited from the master design. Setting one here creates an explicit override
        that survives master edits; reset restores the inherited value.
      </p>
      {rows.map((row) => {
        const overridden = row.property in patch;
        const inheritedValue =
          row.kind === 'number'
            ? (inheritedNumber(row.property as 'x' | 'y' | 'width' | 'fontSize') ?? 0)
            : inherited.type === 'text'
              ? inherited.color
              : '#FFFFFF';
        const value = overridden ? patch[row.property] : inheritedValue;
        return (
          <div key={row.property} className="space-y-1">
            <div className="flex items-center justify-between text-[10px] text-[var(--muted-foreground)]">
              <span>
                {row.label}
                {overridden ? ' · overridden' : ' · inherited'}
              </span>
              <button
                type="button"
                disabled={!overridden}
                aria-label={`Reset ${row.label} override`}
                onClick={() => resetVariantOverride(variantId, layer.id, [row.property])}
                className="rounded px-1 text-[10px] font-medium text-[var(--accent)] outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)] disabled:opacity-40"
              >
                Reset
              </button>
            </div>
            {row.kind === 'number' ? (
              <Input
                type="number"
                aria-label={`Variant ${row.label}`}
                value={Number(value)}
                onChange={(event) => {
                  const next = event.target.valueAsNumber;
                  if (!Number.isFinite(next)) return;
                  if (row.property === 'x' || row.property === 'y') {
                    setVariantOverride(variantId, layer.id, {
                      transform: { [row.property]: next },
                    });
                  } else {
                    setVariantOverride(variantId, layer.id, { [row.property]: next });
                  }
                }}
                className="h-8 font-mono text-[11px] tabular-nums"
              />
            ) : (
              <Input
                aria-label={`Variant ${row.label}`}
                value={String(value)}
                onChange={(event) =>
                  setVariantOverride(variantId, layer.id, { [row.property]: event.target.value })
                }
                className="h-8 font-mono text-[11px]"
              />
            )}
          </div>
        );
      })}
      <Button
        variant="secondary"
        size="sm"
        className="w-full"
        onClick={() => resetVariantOverride(variantId, layer.id)}
      >
        Reset all overrides
      </Button>
    </div>
  );
}

const selectClass =
  'h-8 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--foreground)] outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]';

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
      {children}
    </p>
  );
}

function IconButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="flex h-8 items-center justify-center rounded-md border border-[var(--border)] text-[var(--muted-foreground)] outline-none hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)] [&_svg]:size-3.5"
    >
      {children}
    </button>
  );
}

function NumberField({
  id,
  label,
  value,
  onChange,
  step = 1,
  min,
  disabled,
}: {
  id: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  step?: number;
  min?: number;
  disabled?: boolean;
}) {
  return (
    <Field label={label} htmlFor={id}>
      <Input
        id={id}
        type="number"
        step={step}
        min={min}
        disabled={disabled}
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

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}
