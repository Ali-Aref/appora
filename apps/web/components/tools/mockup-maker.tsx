'use client';

import { Alert, Badge, Button, Panel, PanelBody } from '@appora/ui';
import { Download, Image as ImageIcon, Smartphone, Upload, Wand2 } from 'lucide-react';
import { useRef, useState } from 'react';
import {
  createArtboard,
  createEmptyDocument,
  solid,
  type DeviceLayer,
} from '@appora/design-document';
import {
  DEVICE_FRAME_STYLES,
  getDeviceFrame,
  listDevicePresets,
  resolveDeviceGeometry,
  type DeviceFrameStyle,
} from '@appora/device-library';
import { loadAssetsFromUrls, renderArtboardToCanvas } from '@appora/renderer';
import {
  canvasToBlob,
  downloadBlob,
  formatBytes,
  loadImageFile,
  outputName,
  type LoadedImage,
} from '@/lib/tools/image';

const presets = listDevicePresets({ family: 'phone' });

export function MockupMaker() {
  const [loaded, setLoaded] = useState<LoadedImage | null>(null);
  const [presetId, setPresetId] = useState(presets[0]?.id ?? 'iphone-67');
  const [style, setStyle] = useState<DeviceFrameStyle>('realistic');
  const [background, setBackground] = useState('#0B1020');
  const [padding, setPadding] = useState(80);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    url: string;
    bytes: number;
    width: number;
    height: number;
  } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setResult(null);
    try {
      const next = await loadImageFile(file);
      setLoaded((previous) => {
        if (previous) URL.revokeObjectURL(previous.url);
        return next;
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The image could not be loaded.');
    }
  }

  async function generate() {
    const canvas = canvasRef.current;
    const preset = presets.find((entry) => entry.id === presetId);
    if (!loaded || !canvas || !preset) return;
    setBusy(true);
    setError(null);
    try {
      const frameId = style === 'realistic' ? preset.frameId : `${preset.frameId}-${style}`;
      const frame = getDeviceFrame(frameId);
      if (!frame) throw new Error('The selected device frame is unavailable.');
      const geometry = resolveDeviceGeometry(frame, 'portrait');
      const width = Math.round(geometry.body.width + padding * 2);
      const height = Math.round(geometry.body.height + padding * 2);
      const document = createEmptyDocument(`${preset.name} mockup`);
      const artboard = createArtboard({
        name: 'Mockup',
        width,
        height,
        background: solid(background),
      });
      const assetId = 'mockup_capture';
      const device: DeviceLayer = {
        id: 'mockup_device',
        name: 'Capture',
        type: 'device',
        visible: true,
        locked: false,
        opacity: 1,
        panorama: false,
        transform: {
          x: Math.round((width - geometry.body.width) / 2),
          y: Math.round((height - geometry.body.height) / 2),
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
        },
        deviceId: frame.id,
        deviceVersion: frame.version,
        presetId: preset.id,
        captureAssetId: assetId,
        width: Math.round(geometry.body.width),
        orientation: 'portrait',
        fit: 'cover',
        showShadow: true,
      };
      artboard.layers = [device];
      document.artboards = [artboard];
      const assets = await loadAssetsFromUrls({ [assetId]: loaded.url });
      await renderArtboardToCanvas(canvas, document, 0, {
        assets,
        missingAsset: 'throw',
        scale: 1,
      });
      const blob = await canvasToBlob(canvas, 'png');
      if (result) URL.revokeObjectURL(result.url);
      setResult({ url: URL.createObjectURL(blob), bytes: blob.size, width, height });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The mockup could not be rendered.');
    } finally {
      setBusy(false);
    }
  }

  async function download() {
    if (!result) return;
    try {
      const blob = await (await fetch(result.url)).blob();
      downloadBlob(blob, outputName(`${presetId}-mockup`, 'png'));
    } catch {
      setError('The mockup could not be downloaded.');
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
      <Panel>
        <PanelBody className="space-y-4">
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--surface-muted)] px-6 py-10 text-center transition-colors focus-within:ring-[3px] focus-within:ring-[var(--focus-ring)] hover:border-[var(--accent)]">
            <Upload aria-hidden className="size-6 text-[var(--accent)]" />
            <span className="mt-3 text-[13px] font-medium text-[var(--foreground)]">
              Choose an app capture
            </span>
            <span className="mt-1 text-[11px] text-[var(--muted-foreground)]">
              PNG, JPEG or WebP · rendered locally
            </span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={(event) => void onFile(event.target.files?.[0])}
            />
          </label>

          {error ? <Alert variant="danger">{error}</Alert> : null}

          {loaded ? (
            <div className="flex items-center gap-3 rounded-md border border-[var(--border)] p-2">
              <img
                src={loaded.url}
                alt="Capture to place in the mockup"
                className="h-20 w-14 rounded border border-[var(--border)] object-cover"
              />
              <div className="min-w-0 text-[11px] text-[var(--muted-foreground)]">
                <p className="truncate font-medium text-[var(--foreground)]">{loaded.name}</p>
                <p>
                  {loaded.width} × {loaded.height} · {formatBytes(loaded.byteSize)}
                </p>
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-2">
            <label className="grid gap-1 text-[11px] font-medium text-[var(--foreground)]">
              Device
              <select
                value={presetId}
                onChange={(event) => setPresetId(event.target.value)}
                className="h-9 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[12px] outline-none focus-visible:border-[var(--accent)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
              >
                {presets.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-[11px] font-medium text-[var(--foreground)]">
              Frame style
              <select
                value={style}
                onChange={(event) => setStyle(event.target.value as DeviceFrameStyle)}
                className="h-9 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[12px] capitalize outline-none focus-visible:border-[var(--accent)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
              >
                {DEVICE_FRAME_STYLES.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-[11px] font-medium text-[var(--foreground)]">
              Background
              <input
                type="color"
                value={background}
                onChange={(event) => setBackground(event.target.value)}
                className="h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] p-1"
              />
            </label>
            <label className="grid gap-1 text-[11px] font-medium text-[var(--foreground)]">
              Padding · {padding}px
              <input
                type="range"
                min={0}
                max={220}
                step={8}
                value={padding}
                onChange={(event) => setPadding(Number(event.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </label>
          </div>

          <Button type="button" onClick={() => void generate()} loading={busy} disabled={!loaded}>
            <Wand2 aria-hidden /> Render mockup
          </Button>
          <p className="text-[10px] leading-4 text-[var(--muted-foreground)]">
            Uses the same shared renderer and versioned device geometry as studio exports. The
            capture is cropped to the frame&apos;s screen mask.
          </p>
        </PanelBody>
      </Panel>

      <Panel>
        <PanelBody>
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-[12px] font-semibold text-[var(--foreground)]">
              <Smartphone aria-hidden className="size-4 text-[var(--accent)]" /> Mockup preview
            </p>
            {result ? (
              <Badge variant="outline" className="font-mono">
                {result.width} × {result.height}
              </Badge>
            ) : null}
          </div>

          <div className="mt-3 flex min-h-[420px] items-center justify-center rounded-md border border-dashed border-[var(--border-strong)] bg-[var(--surface-muted)] p-3">
            {result ? (
              <img
                src={result.url}
                alt="Generated device mockup"
                className="max-h-[620px] max-w-full object-contain"
              />
            ) : (
              <div className="text-center text-[11px] text-[var(--muted-foreground)]">
                <ImageIcon aria-hidden className="mx-auto size-5" />
                <p className="mt-2">Add a capture and render a mockup.</p>
              </div>
            )}
          </div>

          {result ? (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button type="button" variant="secondary" onClick={() => void download()}>
                <Download aria-hidden /> Download PNG ({formatBytes(result.bytes)})
              </Button>
              <span className="text-[10px] text-[var(--muted-foreground)]">
                Rendered in this browser tab.
              </span>
            </div>
          ) : null}

          <canvas ref={canvasRef} className="hidden" aria-hidden />
        </PanelBody>
      </Panel>
    </div>
  );
}
