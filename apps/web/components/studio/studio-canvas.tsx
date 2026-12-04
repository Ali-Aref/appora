'use client';

import {
  loadAssetsFromUrls,
  renderArtboardToCanvas,
  type RenderAssets,
  type RenderWarning,
} from '@appora/renderer';
import { Lens } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { layerBounds, layerContains } from '@/lib/studio/bounds';
import { cn } from '@appora/ui';
import { useStudio } from './studio-provider';

type Size = { width: number; height: number };

const assetCache = new Map<string, Promise<RenderAssets>>();

function assetsFor(urls: Record<string, string>): Promise<RenderAssets> {
  const key = JSON.stringify(urls);
  const cached = assetCache.get(key);
  if (cached) return cached;
  const promise = loadAssetsFromUrls(urls);
  assetCache.set(key, promise);
  return promise;
}

export function StudioCanvas({
  onWarnings,
}: {
  onWarnings: (warnings: RenderWarning[]) => void;
}) {
  const document = useStudio((state) => state.document);
  const assets = useStudio((state) => state.assets);
  const artboardIndex = useStudio((state) => state.artboardIndex);
  const selectedLayerId = useStudio((state) => state.selectedLayerId);
  const zoom = useStudio((state) => state.zoom);
  const selectLayer = useStudio((state) => state.selectLayer);
  const execute = useStudio((state) => state.execute);
  const beginDrag = useStudio((state) => state.beginDrag);
  const endDrag = useStudio((state) => state.endDrag);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState<Size>({ width: 0, height: 0 });
  const [renderState, setRenderState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<string | null>(null);
  const [scaleFactor, setScaleFactor] = useState(0.3);

  const artboard = document.artboards[artboardIndex] ?? document.artboards[0];
  const selectedLayer = useMemo(() => {
    if (!selectedLayerId || !artboard) return null;
    return artboard.layers.find((layer) => layer.id === selectedLayerId) ?? null;
  }, [artboard, selectedLayerId]);

  const assetUrls = useMemo(() => {
    const map: Record<string, string> = {};
    for (const asset of assets) map[asset.id] = asset.contentUrl;
    return map;
  }, [assets]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      setStageSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  const scale = useMemo(() => {
    if (!artboard) return 0.3;
    if (zoom !== 'fit') return zoom;
    if (!stageSize.width || !stageSize.height) return 0.3;
    return Math.max(
      0.05,
      Math.min((stageSize.width - 56) / artboard.width, (stageSize.height - 56) / artboard.height, 1),
    );
  }, [artboard, stageSize, zoom]);

  useEffect(() => {
    setScaleFactor(scale);
  }, [scale]);

  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas || !artboard) return;
    setRenderState('loading');

    (async () => {
      try {
        const loaded = await assetsFor(assetUrls);
        if (cancelled) return;
        const result = await renderArtboardToCanvas(canvas, document, artboardIndex, {
          assets: loaded,
          scale,
          missingAsset: 'warn',
        });
        if (cancelled) return;
        onWarnings(result.warnings);
        setRenderState('ready');
        setError(null);
      } catch (reason) {
        if (cancelled) return;
        setError(reason instanceof Error ? reason.message : 'Render failed.');
        setRenderState('error');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [document, artboardIndex, assetUrls, scale, artboard, onWarnings]);

  const drag = useRef<{
    pointerId: number;
    lastX: number;
    lastY: number;
    layerId: string;
    moved: boolean;
  } | null>(null);

  function toLogical(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();
    if (!artboard || rect.width === 0) return null;
    const factor = artboard.width / rect.width;
    return {
      x: (event.clientX - rect.left) * factor,
      y: (event.clientY - rect.top) * factor,
    };
  }

  function handlePointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!artboard) return;
    const point = toLogical(event);
    if (!point) return;
    const hit = [...artboard.layers].reverse().find((layer) => layerContains(layer, point.x, point.y));
    if (!hit) {
      selectLayer(null);
      return;
    }
    selectLayer(hit.id);
    if (hit.locked) return;
    drag.current = {
      pointerId: event.pointerId,
      lastX: point.x,
      lastY: point.y,
      layerId: hit.id,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    beginDrag();
  }

  function handlePointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    const state = drag.current;
    if (!state || state.pointerId !== event.pointerId) return;
    const point = toLogical(event);
    if (!point) return;
    const dx = point.x - state.lastX;
    const dy = point.y - state.lastY;
    if (Math.abs(dx) < 0.1 && Math.abs(dy) < 0.1) return;
    state.lastX = point.x;
    state.lastY = point.y;
    state.moved = true;
    execute({ type: 'layer.translate', layerId: state.layerId, dx, dy });
  }

  function finishDrag(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drag.current || drag.current.pointerId !== event.pointerId) return;
    drag.current = null;
    endDrag();
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLCanvasElement>) {
    if (!selectedLayer) return;
    const step = event.shiftKey ? 10 : 1;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const move = moves[event.key];
    if (!move) return;
    if (selectedLayer.locked) return;
    event.preventDefault();
    execute({ type: 'layer.translate', layerId: selectedLayer.id, dx: move[0], dy: move[1] });
  }

  if (!artboard) {
    return <div className="p-8 text-sm text-[var(--muted-foreground)]">No artboard in this document.</div>;
  }

  const bounds = selectedLayer ? layerBounds(selectedLayer) : null;
  const previewWidth = artboard.width * scaleFactor;
  const previewHeight = artboard.height * scaleFactor;

  return (
    <div
      ref={stageRef}
      className="grid h-full w-full place-items-center overflow-auto bg-[var(--editor-canvas)] p-6"
    >
      <div className="relative shrink-0" style={{ width: previewWidth, height: previewHeight }}>
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`${artboard.name} canvas. Use the layer list and arrow keys to move the selected layer.`}
          tabIndex={0}
          data-studio-canvas="true"
          data-rendered={renderState === 'ready' ? 'true' : 'false'}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          onKeyDown={handleKeyDown}
          className={cn(
            'absolute inset-0 block rounded-sm editor-shadow outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]',
            drag.current ? 'cursor-grabbing' : selectedLayer ? 'cursor-move' : 'cursor-default',
          )}
          style={{ width: previewWidth, height: previewHeight }}
        />
        {renderState === 'loading' ? (
          <div className="absolute inset-0 grid place-items-center bg-black/5">
            <span className="flex items-center gap-2 rounded-full bg-[var(--surface)] px-3 py-1.5 text-[11px] font-medium text-[var(--muted-foreground)] shadow-[var(--shadow-md)]">
              <Lens className="size-3 animate-pulse" aria-hidden />
              Rendering
            </span>
          </div>
        ) : null}
        {renderState === 'error' ? (
          <div className="absolute inset-0 grid place-items-center bg-[var(--danger-soft)]/90 p-4 text-center">
            <p className="max-w-52 text-xs leading-5 text-[var(--danger)]">{error}</p>
          </div>
        ) : null}
        {bounds && renderState === 'ready' ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute border border-[var(--accent)]"
            style={{
              left: bounds.x * scaleFactor,
              top: bounds.y * scaleFactor,
              width: bounds.width * scaleFactor,
              height: bounds.height * scaleFactor,
              transform: `rotate(${bounds.rotation}deg)`,
              transformOrigin: 'center',
              boxShadow: '0 0 0 1px rgba(79,70,229,0.25)',
            }}
          >
            <span className="absolute -top-5 left-0 whitespace-nowrap rounded-sm bg-[var(--accent)] px-1.5 py-0.5 text-[9px] font-medium text-white">
              {selectedLayer?.name}
            </span>
            {['-top-1 -left-1', '-top-1 -right-1', '-bottom-1 -left-1', '-bottom-1 -right-1'].map(
              (position) => (
                <span
                  key={position}
                  className={cn(
                    'absolute size-1.5 rounded-[1px] border border-[var(--accent)] bg-white',
                    position,
                  )}
                />
              ),
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
