'use client';

import { Badge, Button, cn } from '@appora/ui';
import {
  loadAssetsFromUrls,
  renderArtboardToCanvas,
  type RenderAssets,
  type RenderWarning,
} from '@appora/renderer';
import { getFixture } from '@appora/test-fixtures';
import { AlertTriangle, CheckCircle2, Download, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { fixtureAssetUrls } from '@/lib/fixtures';

const cache = new Map<string, Promise<RenderAssets>>();

function assetsFor(fixtureId: string): Promise<RenderAssets> {
  const existing = cache.get(fixtureId);
  if (existing) return existing;
  const promise = loadAssetsFromUrls(fixtureAssetUrls(fixtureId));
  cache.set(fixtureId, promise);
  return promise;
}

type Result = {
  width: number;
  height: number;
  renderMs: number;
  warnings: RenderWarning[];
  fonts: { family: string; weight: number }[];
};

export function RenderLab({
  fixtureId,
  initialArtboard = 0,
}: {
  fixtureId: string;
  initialArtboard?: number;
}) {
  const fixture = getFixture(fixtureId);
  const [artboardIndex, setArtboardIndex] = useState(
    Math.min(Math.max(initialArtboard, 0), fixture.document.artboards.length - 1),
  );
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const render = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setStatus('loading');
    setError(null);
    try {
      const assets = await assetsFor(fixtureId);
      const started = performance.now();
      const rendered = await renderArtboardToCanvas(canvas, fixture.document, artboardIndex, {
        assets,
        scale: 1,
      });
      const renderMs = performance.now() - started;
      const next: Result = {
        width: rendered.width,
        height: rendered.height,
        renderMs,
        warnings: rendered.warnings,
        fonts: rendered.fonts,
      };
      setResult(next);
      setStatus('ready');
      window.__APPORA_RENDER_RESULT__ = {
        fixtureId,
        artboardIndex,
        width: rendered.width,
        height: rendered.height,
        renderMs,
        warnings: rendered.warnings,
        fonts: rendered.fonts,
      };
    } catch (reason) {
      setStatus('error');
      setError(reason instanceof Error ? reason.message : 'Unknown renderer error.');
      window.__APPORA_RENDER_RESULT__ = undefined;
    }
  }, [artboardIndex, fixture, fixtureId]);

  useEffect(() => {
    void render();
  }, [render, nonce]);

  const artboard = fixture.document.artboards[artboardIndex];

  function download() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const anchor = document.createElement('a');
    anchor.href = canvas.toDataURL('image/png');
    anchor.download = `${fixtureId}-${artboardIndex + 1}-${canvas.width}x${canvas.height}.png`;
    anchor.click();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]" data-render-lab={fixtureId}>
      <div>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {fixture.document.artboards.map((item, index) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setArtboardIndex(index)}
              aria-pressed={artboardIndex === index}
              className={cn(
                'rounded-md border px-2.5 py-1 text-[11px] font-medium outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]',
                artboardIndex === index
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-soft-foreground)]'
                  : 'border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--surface-muted)]',
              )}
            >
              {item.name}
            </button>
          ))}
          <Badge variant="outline" className="ml-auto font-mono">
            scale 1.0
          </Badge>
        </div>

        <div className="relative overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--editor-canvas)] p-4">
          <canvas
            ref={canvasRef}
            id="render-lab-canvas"
            role="img"
            aria-label={`${fixture.title}, ${artboard?.name ?? 'artboard'}`}
            data-render-ready={status === 'ready' ? 'true' : 'false'}
            data-artboard-index={artboardIndex}
            data-width={result?.width}
            data-height={result?.height}
            className="mx-auto block h-auto max-h-[78vh] w-auto max-w-full rounded-sm editor-shadow"
          />
          {status === 'loading' ? (
            <div className="absolute inset-0 grid place-items-center bg-[var(--editor-canvas)]/70">
              <span className="rounded-full bg-[var(--surface)] px-3 py-1.5 text-[11px] font-medium text-[var(--muted-foreground)] shadow-[var(--shadow-md)]">
                Rendering at full output size…
              </span>
            </div>
          ) : null}
          {status === 'error' ? (
            <div className="absolute inset-0 grid place-items-center bg-[var(--danger-soft)]/90 p-6 text-center">
              <p className="max-w-md text-xs leading-5 text-[var(--danger)]">{error}</p>
            </div>
          ) : null}
        </div>
        <p className="mt-2 text-[11px] leading-5 text-[var(--muted-foreground)]">
          The canvas backing store is exactly {result?.width ?? artboard?.width} ×{' '}
          {result?.height ?? artboard?.height}. CSS only scales the displayed preview.
        </p>
      </div>

      <aside className="space-y-4">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
            Browser render
          </p>
          <dl className="mt-3 space-y-2 text-[12px]">
            <Row label="Fixture" value={fixtureId} mono />
            <Row label="Artboard" value={artboard?.name ?? '—'} />
            <Row label="Width" value={`${result?.width ?? artboard?.width} px`} mono />
            <Row label="Height" value={`${result?.height ?? artboard?.height} px`} mono />
            <Row
              label="Render time"
              value={result ? `${result.renderMs.toFixed(1)} ms` : '—'}
              mono
            />
            <Row label="Assets" value={String(fixture.assetIds.length)} mono />
          </dl>
          <div className="mt-4 flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => setNonce((value) => value + 1)}>
              <RefreshCw aria-hidden /> Re-render
            </Button>
            <Button size="sm" onClick={download} disabled={status !== 'ready'}>
              <Download aria-hidden /> PNG
            </Button>
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
            <CheckCircle2 aria-hidden className="size-3 text-[var(--success)]" />
            Fonts verified
          </p>
          <ul className="mt-2 space-y-1.5">
            {result?.fonts.map((font) => (
              <li key={`${font.family}-${font.weight}`} className="flex justify-between gap-2 text-[11px]">
                <span className="text-[var(--foreground)]">{font.family}</span>
                <span className="font-mono text-[var(--muted-foreground)]">{font.weight}</span>
              </li>
            )) ?? <li className="text-[11px] text-[var(--muted-foreground)]">Loading…</li>}
          </ul>
        </div>

        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
            {result && result.warnings.length > 0 ? (
              <AlertTriangle aria-hidden className="size-3 text-[var(--warning)]" />
            ) : (
              <CheckCircle2 aria-hidden className="size-3 text-[var(--success)]" />
            )}
            Warnings
          </p>
          {result?.warnings.length ? (
            <ul className="mt-2 space-y-2">
              {result.warnings.map((warning, index) => (
                <li key={`${warning.code}-${index}`} className="text-[11px] leading-5 text-[var(--muted-foreground)]">
                  <span className="font-mono text-[9px] text-[var(--warning)]">{warning.code}</span>
                  <br />
                  {warning.message}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-[11px] leading-5 text-[var(--muted-foreground)]">
              No missing assets, no clipped text, no unknown layers.
            </p>
          )}
        </div>
      </aside>
    </div>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-[var(--muted-foreground)]">{label}</dt>
      <dd className={cn('text-[var(--foreground)]', mono && 'font-mono tabular-nums')}>{value}</dd>
    </div>
  );
}
