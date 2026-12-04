'use client';

import { Skeleton, cn } from '@appora/ui';
import { getFixture } from '@appora/test-fixtures';
import {
  loadAssetsFromUrls,
  renderArtboardToCanvas,
  type RenderAssets,
} from '@appora/renderer';
import { AlertTriangle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { fixtureAssetUrls } from '@/lib/fixtures';

const cache = new Map<string, Promise<RenderAssets>>();

function assetsFor(fixtureId: string): Promise<RenderAssets> {
  const existing = cache.get(fixtureId);
  if (existing) return existing;
  const promise = loadAssetsFromUrls(fixtureAssetUrls(fixtureId));
  cache.set(fixtureId, promise);
  return promise;
}

type FixturePreviewProps = {
  fixtureId: string;
  artboardIndex?: number;
  /** Rendered backing-store scale. Use 1 for exact output dimensions. */
  scale?: number;
  className?: string;
  canvasClassName?: string;
  label?: string;
};

export function FixturePreview({
  fixtureId,
  artboardIndex = 0,
  scale = 0.32,
  className,
  canvasClassName,
  label,
}: FixturePreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<string | null>(null);
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    setState('loading');
    setError(null);

    (async () => {
      try {
        const fixture = getFixture(fixtureId);
        const assets = await assetsFor(fixtureId);
        if (cancelled) return;
        const result = await renderArtboardToCanvas(canvas, fixture.document, artboardIndex, {
          assets,
          scale,
        });
        if (cancelled) return;
        setDimensions({ width: result.width, height: result.height });
        setState('ready');
      } catch (reason) {
        if (cancelled) return;
        setError(reason instanceof Error ? reason.message : 'Render failed.');
        setState('error');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [fixtureId, artboardIndex, scale]);

  const fixture = getFixture(fixtureId);
  const artboard = fixture.document.artboards[artboardIndex] ?? fixture.document.artboards[0];

  return (
    <div className={cn('relative', className)}>
      {state === 'loading' ? (
        <Skeleton className="absolute inset-0 z-10 rounded-[inherit]" />
      ) : null}
      {state === 'error' ? (
        <div className="absolute inset-0 z-10 grid place-items-center rounded-[inherit] bg-[var(--danger-soft)] p-4 text-center">
          <div className="space-y-1.5 text-[var(--danger)]">
            <AlertTriangle aria-hidden className="mx-auto size-5" />
            <p className="text-xs font-medium">Fixture could not render</p>
            <p className="max-w-56 text-[11px] opacity-80">{error}</p>
          </div>
        </div>
      ) : null}
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={label ?? `${fixture.title} render`}
        data-rendered={state === 'ready' ? 'true' : 'false'}
        data-fixture={fixtureId}
        data-width={dimensions?.width}
        data-height={dimensions?.height}
        className={cn(
          'block h-auto w-full rounded-[inherit]',
          state !== 'ready' && 'opacity-0',
          canvasClassName,
        )}
        style={{ aspectRatio: artboard ? `${artboard.width} / ${artboard.height}` : undefined }}
      />
    </div>
  );
}

export function FixtureDimensions({ fixtureId, artboardIndex = 0 }: { fixtureId: string; artboardIndex?: number }) {
  const artboard = getFixture(fixtureId).document.artboards[artboardIndex];
  if (!artboard) return null;
  return (
    <span className="font-mono text-[11px] tabular-nums text-[var(--muted-foreground)]">
      {artboard.width} × {artboard.height}
    </span>
  );
}
