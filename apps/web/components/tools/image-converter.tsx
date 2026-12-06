'use client';

import { Alert, Badge, Button, Panel, PanelBody } from '@appora/ui';
import { ArrowRight, Download, Image as ImageIcon, Settings2, Upload } from 'lucide-react';
import { useState } from 'react';
import {
  canvasToBlob,
  downloadBlob,
  drawResized,
  formatBytes,
  loadImageFile,
  outputName,
  type LoadedImage,
} from '@/lib/tools/image';

type Format = 'png' | 'jpeg' | 'webp';

export function ImageConverter() {
  const [loaded, setLoaded] = useState<LoadedImage | null>(null);
  const [format, setFormat] = useState<Format>('jpeg');
  const [quality, setQuality] = useState(82);
  const [scale, setScale] = useState(100);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    url: string;
    bytes: number;
    width: number;
    height: number;
    elapsed: number;
  } | null>(null);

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

  async function convert() {
    if (!loaded) return;
    setBusy(true);
    setError(null);
    const started = performance.now();
    try {
      const width = Math.max(1, Math.round(loaded.width * (scale / 100)));
      const height = Math.max(1, Math.round(loaded.height * (scale / 100)));
      const canvas = drawResized(loaded.image, width, height, 'contain', '#ffffff');
      const blob = await canvasToBlob(canvas, format, quality / 100);
      if (result) URL.revokeObjectURL(result.url);
      setResult({
        url: URL.createObjectURL(blob),
        bytes: blob.size,
        width,
        height,
        elapsed: Math.round(performance.now() - started),
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The conversion failed.');
    } finally {
      setBusy(false);
    }
  }

  async function download() {
    if (!result || !loaded) return;
    try {
      const response = await fetch(result.url);
      const blob = await response.blob();
      const extension = format === 'jpeg' ? 'jpg' : format;
      downloadBlob(blob, outputName(loaded.name, extension));
    } catch {
      setError('The converted file could not be downloaded.');
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
      <Panel>
        <PanelBody className="space-y-4">
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--surface-muted)] px-6 py-12 text-center transition-colors focus-within:ring-[3px] focus-within:ring-[var(--focus-ring)] hover:border-[var(--accent)]">
            <Upload aria-hidden className="size-6 text-[var(--accent)]" />
            <span className="mt-3 text-[13px] font-medium text-[var(--foreground)]">
              Choose an image
            </span>
            <span className="mt-1 text-[11px] text-[var(--muted-foreground)]">
              PNG, JPEG or WebP · local conversion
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
            <div className="space-y-3">
              <img
                src={loaded.url}
                alt="Source image"
                className="max-h-[320px] w-full rounded-md border border-[var(--border)] bg-[var(--surface-muted)] object-contain"
              />
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--muted-foreground)]">
                <Badge variant="outline" className="gap-1 font-mono">
                  <ImageIcon aria-hidden className="size-3" /> {loaded.width} × {loaded.height}
                </Badge>
                <span>{loaded.type}</span>
                <span>·</span>
                <span>{formatBytes(loaded.byteSize)}</span>
              </div>
            </div>
          ) : null}
        </PanelBody>
      </Panel>

      <Panel>
        <PanelBody className="space-y-3">
          <p className="flex items-center gap-2 text-[12px] font-semibold text-[var(--foreground)]">
            <Settings2 aria-hidden className="size-4 text-[var(--accent)]" /> Output settings
          </p>

          <div className="grid grid-cols-2 gap-2">
            <label className="grid gap-1 text-[11px] font-medium text-[var(--foreground)]">
              Format
              <select
                value={format}
                onChange={(event) => setFormat(event.target.value as Format)}
                className="h-9 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[12px] outline-none focus-visible:border-[var(--accent)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
              >
                <option value="png">PNG</option>
                <option value="jpeg">JPEG</option>
                <option value="webp">WebP</option>
              </select>
            </label>
            <label className="grid gap-1 text-[11px] font-medium text-[var(--foreground)]">
              Scale
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={10}
                  max={100}
                  value={scale}
                  onChange={(event) =>
                    setScale(Math.min(100, Math.max(10, Number(event.target.value) || 100)))
                  }
                  className="h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 font-mono text-[12px] outline-none focus-visible:border-[var(--accent)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
                />
                <span className="text-[11px] text-[var(--muted-foreground)]">%</span>
              </div>
            </label>
          </div>

          {format !== 'png' ? (
            <label className="grid gap-1 text-[11px] font-medium text-[var(--foreground)]">
              Quality · {quality}
              <input
                type="range"
                min={30}
                max={100}
                value={quality}
                onChange={(event) => setQuality(Number(event.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </label>
          ) : (
            <p className="text-[10px] leading-4 text-[var(--muted-foreground)]">
              PNG uses lossless compression. Choose JPEG or WebP for a smaller file.
            </p>
          )}

          <Button type="button" onClick={() => void convert()} loading={busy} disabled={!loaded}>
            Convert locally
          </Button>

          {result ? (
            <div className="space-y-3 rounded-md border border-[var(--border)] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-mono text-[var(--foreground)]">
                  {result.width} × {result.height}
                </span>
                <span className="text-[var(--muted-foreground)]">
                  {format.toUpperCase()} · {formatBytes(result.bytes)} · {result.elapsed} ms
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[10px] text-[var(--muted-foreground)]">
                <span>
                  Source {formatBytes(loaded!.byteSize)}
                  <ArrowRight aria-hidden className="mx-1 inline size-3" />
                  {formatBytes(result.bytes)}
                </span>
                <Badge variant={result.bytes < loaded!.byteSize ? 'success' : 'warning'}>
                  {result.bytes < loaded!.byteSize
                    ? `${Math.round((1 - result.bytes / loaded!.byteSize) * 100)}% smaller`
                    : 'larger than source'}
                </Badge>
              </div>
              <img
                src={result.url}
                alt="Converted result"
                className="max-h-[260px] w-full rounded border border-[var(--border)] object-contain"
              />
              <Button type="button" variant="secondary" onClick={() => void download()}>
                <Download aria-hidden /> Download{' '}
                {format === 'jpeg' ? 'JPEG' : format.toUpperCase()}
              </Button>
            </div>
          ) : null}

          <p className="text-[10px] leading-4 text-[var(--muted-foreground)]">
            Conversion happens in a canvas in this tab. JPEG always flattens transparency onto
            white.
          </p>
        </PanelBody>
      </Panel>
    </div>
  );
}
