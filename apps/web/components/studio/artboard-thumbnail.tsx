'use client';

import { loadAssetsFromUrls, renderArtboardToCanvas, type RenderAssets } from '@appora/renderer';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { DesignDocument } from '@appora/design-document';
import type { StudioAsset } from '@/lib/studio/store';

const assetCache = new Map<string, Promise<RenderAssets>>();

function assetsFor(urls: Record<string, string>): Promise<RenderAssets> {
  const key = JSON.stringify(urls);
  const cached = assetCache.get(key);
  if (cached) return cached;
  const promise = loadAssetsFromUrls(urls);
  assetCache.set(key, promise);
  return promise;
}

/**
 * Debounced, viewport-culled artboard thumbnail. Mounting a thumbnail does not
 * render anything until it intersects the strip; edits are coalesced so a drag
 * does not trigger one full render per pointer move.
 */
export function ArtboardThumbnail({
  document,
  index,
  assets,
  maxWidth,
  maxHeight,
  alt,
}: {
  document: DesignDocument;
  index: number;
  assets: StudioAsset[];
  maxWidth: number;
  maxHeight: number;
  alt?: string;
}) {
  const artboard = document.artboards[index];
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(false);

  const assetUrls = useMemo(() => {
    const map: Record<string, string> = {};
    for (const asset of assets) map[asset.id] = asset.contentUrl;
    return map;
  }, [assets]);

  const scale = useMemo(() => {
    if (!artboard) return 0.1;
    return Math.max(0.01, Math.min(maxWidth / artboard.width, maxHeight / artboard.height));
  }, [artboard, maxWidth, maxHeight]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setVisible(true);
      },
      { rootMargin: '120px' },
    );
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || !artboard) return;
    let cancelled = false;
    let frame = 0;
    const timer = setTimeout(() => {
      frame = requestAnimationFrame(() => {
        void (async () => {
          const canvas = canvasRef.current;
          if (!canvas || cancelled) return;
          try {
            const loaded = await assetsFor(assetUrls);
            if (cancelled) return;
            await renderArtboardToCanvas(canvas, document, index, {
              assets: loaded,
              scale,
              missingAsset: 'warn',
            });
            if (!cancelled) canvas.dataset.rendered = 'true';
          } catch {
            if (!cancelled) canvas.dataset.rendered = 'error';
          }
        })();
      });
    }, 140);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [visible, document, index, assetUrls, scale, artboard]);

  if (!artboard) return null;
  const width = Math.max(1, Math.round(artboard.width * scale));
  const height = Math.max(1, Math.round(artboard.height * scale));

  return (
    <div
      ref={hostRef}
      className="grid place-items-center overflow-hidden rounded-[3px] bg-[var(--editor-canvas)]"
      style={{ width, height }}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={alt ?? `${artboard.name} thumbnail`}
        data-artboard-thumbnail="true"
        className="block"
        style={{ width, height }}
      />
    </div>
  );
}
