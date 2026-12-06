'use client';

import { Alert, Badge, Button, Panel, PanelBody } from '@appora/ui';
import { CheckCircle2, Download, Image as ImageIcon, Ruler, Upload, XCircle } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  acceptedSizes,
  canonicalSize,
  checkTargetSize,
  orientationOf,
  type StoreSpecification,
  type StoreTarget,
} from '@appora/store-specs';
import {
  canvasToBlob,
  downloadBlob,
  drawResized,
  formatBytes,
  loadImageFile,
  outputName,
  type LoadedImage,
} from '@/lib/tools/image';

type FlatTarget = { target: StoreTarget; storeName: string };

export function DimensionValidator({ specifications }: { specifications: StoreSpecification[] }) {
  const targets = useMemo<FlatTarget[]>(
    () =>
      specifications.flatMap((specification) =>
        specification.targets.map((target) => ({ target, storeName: specification.name })),
      ),
    [specifications],
  );
  const [loaded, setLoaded] = useState<LoadedImage | null>(null);
  const [targetId, setTargetId] = useState(targets[0]?.target.id ?? '');
  const [sizeKey, setSizeKey] = useState('');
  const [mode, setMode] = useState<'cover' | 'contain'>('cover');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ url: string; bytes: number } | null>(null);
  const [alpha, setAlpha] = useState<'unknown' | 'alpha' | 'opaque'>('unknown');

  const current = targets.find((entry) => entry.target.id === targetId) ?? targets[0];
  const check = useMemo(
    () => (loaded && current ? checkTargetSize(current.target, loaded) : null),
    [loaded, current],
  );

  const sizes = useMemo(() => {
    if (!current) return [];
    if (current.target.sizeRule.mode === 'exact') {
      return [
        ...acceptedSizes(current.target, 'portrait').map((size) => ({
          ...size,
          orientation: 'portrait' as const,
        })),
        ...acceptedSizes(current.target, 'landscape').map((size) => ({
          ...size,
          orientation: 'landscape' as const,
        })),
      ];
    }
    return [
      { ...current.target.sizeRule.preferred.portrait, orientation: 'portrait' as const },
      { ...current.target.sizeRule.preferred.landscape, orientation: 'landscape' as const },
    ];
  }, [current]);

  useEffect(() => {
    if (!current || !loaded) return;
    const orientation = orientationOf(loaded);
    const preferred = canonicalSize(current.target, orientation);
    setSizeKey(`${preferred.width}x${preferred.height}`);
  }, [current, loaded]);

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
      setAlpha(detectAlpha(next));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The image could not be loaded.');
    }
  }

  async function resize() {
    if (!loaded || !current) return;
    const [width, height] = sizeKey.split('x').map(Number);
    if (!width || !height) return;
    setBusy(true);
    setError(null);
    try {
      const canvas = drawResized(loaded.image, width, height, mode, '#ffffff');
      const blob = await canvasToBlob(canvas, 'png');
      if (result) URL.revokeObjectURL(result.url);
      setResult({ url: URL.createObjectURL(blob), bytes: blob.size });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The resize failed.');
    } finally {
      setBusy(false);
    }
  }

  function download() {
    if (!result || !loaded) return;
    void fetch(result.url)
      .then((response) => response.blob())
      .then((blob) => downloadBlob(blob, outputName('appora-validated', 'png')))
      .catch(() => setError('The resized file could not be downloaded.'));
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
      <Panel>
        <PanelBody className="space-y-4">
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--surface-muted)] px-6 py-12 text-center outline-none transition-colors focus-within:ring-[3px] focus-within:ring-[var(--focus-ring)] hover:border-[var(--accent)]">
            <Upload aria-hidden className="size-6 text-[var(--accent)]" />
            <span className="mt-3 text-[13px] font-medium text-[var(--foreground)]">
              Choose a screenshot
            </span>
            <span className="mt-1 text-[11px] text-[var(--muted-foreground)]">
              PNG, JPEG or WebP · processed locally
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
                alt="Screenshot to validate"
                className="max-h-[320px] w-full rounded-md border border-[var(--border)] bg-[var(--surface-muted)] object-contain"
              />
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--muted-foreground)]">
                <Badge variant="outline" className="gap-1 font-mono">
                  <ImageIcon aria-hidden className="size-3" /> {loaded.width} × {loaded.height}
                </Badge>
                <span>{loaded.type}</span>
                <span>·</span>
                <span>
                  {alpha === 'alpha'
                    ? 'contains alpha'
                    : alpha === 'opaque'
                      ? 'opaque'
                      : 'alpha unverified'}
                </span>
              </div>
            </div>
          ) : null}

          <div className="grid gap-3">
            <label className="grid gap-1 text-[11px] font-medium text-[var(--foreground)]">
              Store target
              <select
                value={targetId}
                onChange={(event) => setTargetId(event.target.value)}
                className="h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[12px] outline-none focus-visible:border-[var(--accent)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
              >
                {specifications.map((specification) => (
                  <optgroup
                    key={specification.id}
                    label={`${specification.name} ${specification.version}`}
                  >
                    {specification.targets.map((target) => (
                      <option key={target.id} value={target.id}>
                        {target.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
            {current ? (
              <p className="text-[10px] leading-4 text-[var(--muted-foreground)]">
                {current.storeName} · {current.target.displayGroup} ·{' '}
                {current.target.formats.join(', ')} · {current.target.transparency} alpha · max{' '}
                {formatBytes(current.target.maxBytes)}
              </p>
            ) : null}
          </div>
        </PanelBody>
      </Panel>

      <Panel>
        <PanelBody className="space-y-4">
          <div className="flex items-center gap-2">
            <Ruler aria-hidden className="size-4 text-[var(--accent)]" />
            <p className="text-[12px] font-semibold text-[var(--foreground)]">Validation</p>
          </div>

          {!loaded ? (
            <p className="rounded-md border border-dashed border-[var(--border-strong)] px-4 py-12 text-center text-[11px] text-[var(--muted-foreground)]">
              Add a screenshot to check it against the selected store target.
            </p>
          ) : check ? (
            <div
              className={`rounded-md border px-3 py-3 text-[11px] leading-5 ${
                check.ok
                  ? 'border-[var(--success)]/40 bg-[var(--success-soft)] text-[var(--success)]'
                  : 'border-[var(--danger)]/40 bg-[var(--danger-soft)] text-[var(--danger)]'
              }`}
            >
              <p className="flex items-center gap-1.5 font-medium">
                {check.ok ? (
                  <CheckCircle2 aria-hidden className="size-3.5" />
                ) : (
                  <XCircle aria-hidden className="size-3.5" />
                )}
                {check.ok
                  ? check.exact
                    ? 'Exact size match'
                    : 'Accepted aspect ratio'
                  : 'Size rejected'}
              </p>
              <p className="mt-1">
                {check.ok
                  ? (check.note ?? 'The file already matches an accepted dimension.')
                  : check.reason}
              </p>
            </div>
          ) : null}

          {alpha === 'alpha' && current?.target.transparency === 'forbidden' ? (
            <Alert variant="warning" title="Transparency is not accepted">
              This image contains alpha pixels. The resize below fills transparent areas with white.
            </Alert>
          ) : null}

          {sizes.length > 0 ? (
            <div className="grid gap-3">
              <label className="grid gap-1 text-[11px] font-medium text-[var(--foreground)]">
                Resize to
                <select
                  value={sizeKey}
                  onChange={(event) => setSizeKey(event.target.value)}
                  className="h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 font-mono text-[12px] outline-none focus-visible:border-[var(--accent)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
                >
                  {sizes.map((size) => (
                    <option
                      key={`${size.width}x${size.height}-${size.orientation}`}
                      value={`${size.width}x${size.height}`}
                    >
                      {size.width} × {size.height} · {size.orientation}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-[11px] font-medium text-[var(--foreground)]">
                Fit
                <select
                  value={mode}
                  onChange={(event) => setMode(event.target.value as 'cover' | 'contain')}
                  className="h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[12px] outline-none focus-visible:border-[var(--accent)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
                >
                  <option value="cover">Crop to fill (cover)</option>
                  <option value="contain">Letterbox (contain)</option>
                </select>
              </label>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  onClick={() => void resize()}
                  loading={busy}
                  disabled={!loaded}
                >
                  Resize locally
                </Button>
                {result ? (
                  <Button type="button" variant="secondary" onClick={download}>
                    <Download aria-hidden /> Download PNG ({formatBytes(result.bytes)})
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}

          {result ? (
            <div className="rounded-md border border-[var(--border)] p-2">
              <img
                src={result.url}
                alt="Resized result"
                className="max-h-[320px] w-full object-contain"
              />
            </div>
          ) : null}

          <p className="text-[10px] leading-4 text-[var(--muted-foreground)]">
            The file never leaves this browser tab. A pass here is advisory and does not guarantee
            store review approval.
          </p>
        </PanelBody>
      </Panel>
    </div>
  );
}

function detectAlpha(image: LoadedImage): 'alpha' | 'opaque' | 'unknown' {
  try {
    const canvas = document.createElement('canvas');
    const width = Math.min(256, image.image.naturalWidth);
    const height = Math.min(256, image.image.naturalHeight);
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return 'unknown';
    ctx.drawImage(image.image, 0, 0, width, height);
    const data = ctx.getImageData(0, 0, width, height).data;
    for (let index = 3; index < data.length; index += 4) {
      if (data[index]! < 255) return 'alpha';
    }
    return 'opaque';
  } catch {
    return 'unknown';
  }
}
