'use client';

import {
  loadAssetsFromUrls,
  renderArtboardToCanvas,
  type RenderAssets,
  type RenderWarning,
} from '@appora/renderer';
import { findLayer, type Layer } from '@appora/design-document';
import {
  ArrowDown,
  ArrowUp,
  Clipboard,
  Copy,
  Eye,
  EyeOff,
  Group as GroupIcon,
  Layers3,
  Lens,
  Lock,
  LockOpen,
  CopyPlus,
  Trash2,
  Ungroup,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildSnapTargets,
  hitTest,
  layerBounds,
  layerWorldBounds,
  layersInMarquee,
  selectionWorldBounds,
  snapRect,
  type SnapGuide,
  type WorldBounds,
} from '@/lib/studio/bounds';
import { cn } from '@appora/ui';
import { StudioRulers, RULER_SIZE } from './studio-rulers';
import { useStudio, useStudioStore } from './studio-provider';

type Size = { width: number; height: number };
type Point = { x: number; y: number };
type Corner = 'nw' | 'ne' | 'sw' | 'se';

const assetCache = new Map<string, Promise<RenderAssets>>();

function assetsFor(urls: Record<string, string>): Promise<RenderAssets> {
  const key = JSON.stringify(urls);
  const cached = assetCache.get(key);
  if (cached) return cached;
  const promise = loadAssetsFromUrls(urls);
  assetCache.set(key, promise);
  return promise;
}

type Interaction =
  | {
      kind: 'move';
      pointerId: number;
      start: Point;
      applied: { dx: number; dy: number };
      ids: string[];
      startBounds: WorldBounds | null;
      targets: ReturnType<typeof buildSnapTargets>;
      moved: boolean;
    }
  | {
      kind: 'resize';
      pointerId: number;
      layerId: string;
      corner: Corner;
      start: Point;
      startX: number;
      startY: number;
      startWidth: number;
      startHeight: number;
      rotation: number;
      moved: boolean;
    }
  | {
      kind: 'rotate';
      pointerId: number;
      layerId: string;
      center: Point;
      startAngle: number;
      startRotation: number;
      moved: boolean;
    }
  | {
      kind: 'marquee';
      pointerId: number;
      start: Point;
      current: Point;
      additive: boolean;
      moved: boolean;
    }
  | {
      kind: 'pan';
      pointerId: number;
      startClient: Point;
      startCamera: Point;
    }
  | {
      kind: 'guide';
      pointerId: number;
      guideId: string;
      axis: 'x' | 'y';
      artboardId: string;
    };

type ContextMenuState = { x: number; y: number } | null;

export function StudioCanvas({ onWarnings }: { onWarnings: (warnings: RenderWarning[]) => void }) {
  const designDocument = useStudio((state) => state.document);
  const assets = useStudio((state) => state.assets);
  const artboardIndex = useStudio((state) => state.artboardIndex);
  const selectedLayerIds = useStudio((state) => state.selectedLayerIds);
  const selectedLayerId = useStudio((state) => state.selectedLayerId);
  const zoom = useStudio((state) => state.zoom);
  const setZoom = useStudio((state) => state.setZoom);
  const selectLayer = useStudio((state) => state.selectLayer);
  const selectLayers = useStudio((state) => state.selectLayers);
  const execute = useStudio((state) => state.execute);
  const beginDrag = useStudio((state) => state.beginDrag);
  const endDrag = useStudio((state) => state.endDrag);
  const reorderLayer = useStudio((state) => state.reorderLayer);
  const duplicateSelected = useStudio((state) => state.duplicateSelected);
  const deleteSelected = useStudio((state) => state.deleteSelected);
  const groupSelected = useStudio((state) => state.groupSelected);
  const ungroupSelected = useStudio((state) => state.ungroupSelected);
  const copySelected = useStudio((state) => state.copySelected);
  const pasteClipboard = useStudio((state) => state.pasteClipboard);
  const clipboardCount = useStudio((state) => state.clipboardCount);
  const store = useStudioStore();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const [viewportSize, setViewportSize] = useState<Size>({ width: 0, height: 0 });
  const [camera, setCamera] = useState<Point>({ x: 40, y: 40 });
  const [renderState, setRenderState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<string | null>(null);
  const [activeGuides, setActiveGuides] = useState<SnapGuide[]>([]);
  const [marquee, setMarquee] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const [spacePressed, setSpacePressed] = useState(false);
  const [contextMenu, setContextMenu] = useState<ContextMenuState>(null);
  const interaction = useRef<Interaction | null>(null);
  const canvasReady = useRef(false);

  const artboard = designDocument.artboards[artboardIndex] ?? designDocument.artboards[0];

  const assetUrls = useMemo(() => {
    const map: Record<string, string> = {};
    for (const asset of assets) map[asset.id] = asset.contentUrl;
    return map;
  }, [assets]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      setViewportSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(viewport);
    return () => observer.disconnect();
  }, []);

  const scale = useMemo(() => {
    if (!artboard) return 0.3;
    if (zoom !== 'fit') return Math.max(0.05, Math.min(4, zoom));
    if (!viewportSize.width || !viewportSize.height) return 0.3;
    const availableWidth = Math.max(120, viewportSize.width - RULER_SIZE - 96);
    const availableHeight = Math.max(120, viewportSize.height - RULER_SIZE - 96);
    return Math.max(
      0.05,
      Math.min(availableWidth / artboard.width, availableHeight / artboard.height, 1),
    );
  }, [artboard, viewportSize, zoom]);

  useEffect(() => {
    if (!artboard || viewportSize.width === 0 || viewportSize.height === 0) return;
    setCamera({
      x: Math.round((viewportSize.width - artboard.width * scale) / 2),
      y: Math.round((viewportSize.height - artboard.height * scale) / 2),
    });
  }, [
    scale,
    artboard?.id,
    artboard?.width,
    artboard?.height,
    viewportSize.width,
    viewportSize.height,
  ]);

  useEffect(() => {
    let cancelled = false;
    let frame = 0;
    const canvas = canvasRef.current;
    if (!canvas || !artboard) return;
    if (!canvasReady.current) setRenderState('loading');
    frame = requestAnimationFrame(() => {
      void (async () => {
        try {
          const loaded = await assetsFor(assetUrls);
          if (cancelled) return;
          const result = await renderArtboardToCanvas(canvas, designDocument, artboardIndex, {
            assets: loaded,
            scale,
            missingAsset: 'warn',
          });
          if (cancelled) return;
          canvasReady.current = true;
          onWarnings(result.warnings);
          setRenderState('ready');
          setError(null);
        } catch (reason) {
          if (cancelled) return;
          setError(reason instanceof Error ? reason.message : 'Render failed.');
          setRenderState('error');
        }
      })();
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [designDocument, artboardIndex, assetUrls, scale, artboard, onWarnings]);

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const editing =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;
      if (editing) return;
      if (event.code === 'Space') {
        event.preventDefault();
        setSpacePressed(true);
      }
    };
    const up = (event: KeyboardEvent) => {
      if (event.code === 'Space') setSpacePressed(false);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  useEffect(() => {
    if (!contextMenu) return;
    const close = () => setContextMenu(null);
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    window.addEventListener('pointerdown', close);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', key);
    };
  }, [contextMenu]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const next = Math.max(0.05, Math.min(4, scale * Math.exp(-event.deltaY * 0.0015)));
      setZoom(Number(next.toFixed(3)));
    };
    viewport.addEventListener('wheel', wheel, { passive: false });
    return () => viewport.removeEventListener('wheel', wheel);
  }, [scale, setZoom]);

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMarquee(null);
        setContextMenu(null);
        setActiveGuides([]);
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  function toLogical(clientX: number, clientY: number): Point {
    const rect = viewportRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left - camera.x) / scale,
      y: (clientY - rect.top - camera.y) / scale,
    };
  }

  function toScreen(point: Point): Point {
    return { x: camera.x + point.x * scale, y: camera.y + point.y * scale };
  }

  function startPan(event: React.PointerEvent<HTMLElement>) {
    interaction.current = {
      kind: 'pan',
      pointerId: event.pointerId,
      startClient: { x: event.clientX, y: event.clientY },
      startCamera: { ...camera },
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function beginMove(event: React.PointerEvent<HTMLElement>, hit: Layer) {
    const state = store.getState();
    const ids = state.selectedLayerIds.includes(hit.id) ? state.selectedLayerIds : [hit.id];
    const movable = ids.filter((id) => {
      const layer = findLayer(designDocument, id);
      return layer && !layer.locked;
    });
    if (movable.length === 0) return;
    beginDrag(movable.length > 1 ? 'Move layers' : 'Move layer');
    interaction.current = {
      kind: 'move',
      pointerId: event.pointerId,
      start: toLogical(event.clientX, event.clientY),
      applied: { dx: 0, dy: 0 },
      ids: movable,
      startBounds: selectionWorldBounds(designDocument, artboard, movable),
      targets: buildSnapTargets(designDocument, artboard, movable),
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.button === 1 || spacePressed) {
      event.preventDefault();
      startPan(event);
      return;
    }
    if (event.button !== 0) return;
    const target = event.target as HTMLElement;
    if (target.closest('[data-studio-handle]') || target.closest('[data-studio-guide]')) return;
    if (target.closest('[data-studio-menu]')) return;

    const point = toLogical(event.clientX, event.clientY);
    const hit = hitTest(designDocument, artboard, point.x, point.y);
    setContextMenu(null);

    if (hit) {
      const additive = event.shiftKey || event.metaKey || event.ctrlKey;
      if (additive) {
        selectLayer(hit.id, true);
        return;
      }
      if (!selectedLayerIds.includes(hit.id)) selectLayer(hit.id);
      beginMove(event, hit);
      return;
    }

    if (!event.shiftKey && !event.metaKey && !event.ctrlKey) selectLayers([]);
    interaction.current = {
      kind: 'marquee',
      pointerId: event.pointerId,
      start: point,
      current: point,
      additive: event.shiftKey || event.metaKey || event.ctrlKey,
      moved: false,
    };
    setMarquee({ x: point.x, y: point.y, width: 0, height: 0 });
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const state = interaction.current;
    if (!state || state.pointerId !== event.pointerId) return;

    if (state.kind === 'pan') {
      setCamera({
        x: state.startCamera.x + (event.clientX - state.startClient.x),
        y: state.startCamera.y + (event.clientY - state.startClient.y),
      });
      return;
    }

    const point = toLogical(event.clientX, event.clientY);

    if (state.kind === 'move') {
      const rawDx = point.x - state.start.x;
      const rawDy = point.y - state.start.y;
      if (!state.moved && Math.hypot(rawDx, rawDy) * scale < 2) return;
      state.moved = true;
      const snapped = state.startBounds
        ? snapRect(state.startBounds, { dx: rawDx, dy: rawDy }, state.targets, 8 / scale)
        : { dx: rawDx, dy: rawDy, guides: [] };
      const dx = snapped.dx - state.applied.dx;
      const dy = snapped.dy - state.applied.dy;
      state.applied = { dx: snapped.dx, dy: snapped.dy };
      setActiveGuides(snapped.guides);
      for (const id of state.ids) {
        execute({ type: 'layer.translate', layerId: id, dx, dy });
      }
      return;
    }

    if (state.kind === 'resize') {
      const startLayer = findLayer(designDocument, state.layerId);
      if (!startLayer) return;
      const radians = (-state.rotation * Math.PI) / 180;
      const dx = point.x - state.start.x;
      const dy = point.y - state.start.y;
      const localDx = dx * Math.cos(radians) - dy * Math.sin(radians);
      const localDy = dx * Math.sin(radians) + dy * Math.cos(radians);
      const signX = state.corner.includes('e') ? 1 : -1;
      const signY = state.corner.includes('s') ? 1 : -1;
      let width = Math.max(8, state.startWidth + localDx * signX);
      let height = Math.max(8, state.startHeight + localDy * signY);
      if (event.shiftKey && startLayer.type !== 'device') {
        const aspect = state.startWidth / Math.max(1, state.startHeight);
        if (Math.abs(width - state.startWidth) > Math.abs(height - state.startHeight)) {
          height = width / aspect;
        } else {
          width = height * aspect;
        }
      }
      if (startLayer.type !== 'device') {
        execute({ type: 'layer.size.set', layerId: state.layerId, width, height });
      } else {
        execute({ type: 'layer.size.set', layerId: state.layerId, width });
      }
      const nextX = signX < 0 ? state.startX + (state.startWidth - width) : state.startX;
      const nextY = signY < 0 ? state.startY + (state.startHeight - height) : state.startY;
      if (nextX !== state.startX || nextY !== state.startY) {
        execute({
          type: 'layer.transform.set',
          layerId: state.layerId,
          patch: { x: nextX, y: nextY },
        });
      }
      state.moved = true;
      return;
    }

    if (state.kind === 'rotate') {
      const angle =
        (Math.atan2(point.y - state.center.y, point.x - state.center.x) * 180) / Math.PI;
      let rotation = state.startRotation + (angle - state.startAngle);
      if (event.shiftKey) rotation = Math.round(rotation / 15) * 15;
      execute({ type: 'layer.transform.set', layerId: state.layerId, patch: { rotation } });
      state.moved = true;
      return;
    }

    if (state.kind === 'marquee') {
      state.current = point;
      state.moved = true;
      setMarquee({
        x: Math.min(state.start.x, point.x),
        y: Math.min(state.start.y, point.y),
        width: Math.abs(point.x - state.start.x),
        height: Math.abs(point.y - state.start.y),
      });
      return;
    }

    if (state.kind === 'guide') {
      const position =
        state.axis === 'x'
          ? Math.max(0, Math.min(artboard?.width ?? 0, point.x))
          : Math.max(0, Math.min(artboard?.height ?? 0, point.y));
      execute({
        type: 'guide.move',
        artboardId: state.artboardId,
        guideId: state.guideId,
        position,
      });
    }
  }

  function finishInteraction(event: React.PointerEvent<HTMLDivElement>) {
    const state = interaction.current;
    if (!state || state.pointerId !== event.pointerId) return;
    interaction.current = null;
    setActiveGuides([]);
    setMarquee(null);

    if (
      state.kind === 'move' ||
      state.kind === 'resize' ||
      state.kind === 'rotate' ||
      state.kind === 'guide'
    ) {
      if (state.kind === 'move' || state.kind === 'resize' || state.kind === 'rotate') endDrag();
      else endDrag();
      return;
    }
    if (state.kind === 'marquee') {
      if (state.moved && artboard) {
        const hits = layersInMarquee(designDocument, artboard, {
          x: Math.min(state.start.x, state.current.x),
          y: Math.min(state.start.y, state.current.y),
          width: Math.abs(state.current.x - state.start.x),
          height: Math.abs(state.current.y - state.start.y),
        });
        if (state.additive) {
          selectLayers([...new Set([...store.getState().selectedLayerIds, ...hits])]);
        } else if (hits.length > 0) {
          selectLayers(hits);
        }
      }
    }
  }

  function beginResize(event: React.PointerEvent<HTMLDivElement>, corner: Corner) {
    event.preventDefault();
    event.stopPropagation();
    if (!selectedLayerId) return;
    const layer = findLayer(designDocument, selectedLayerId);
    if (!layer || layer.locked) return;
    const bounds = layerBounds(layer);
    beginDrag('Resize layer');
    interaction.current = {
      kind: 'resize',
      pointerId: event.pointerId,
      layerId: selectedLayerId,
      corner,
      start: toLogical(event.clientX, event.clientY),
      startX: bounds.x,
      startY: bounds.y,
      startWidth: bounds.width,
      startHeight: bounds.height,
      rotation: bounds.rotation,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function beginRotate(event: React.PointerEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (!selectedLayerId || !artboard) return;
    const layer = findLayer(designDocument, selectedLayerId);
    if (!layer || layer.locked) return;
    const bounds = layerWorldBounds(designDocument, artboard, selectedLayerId);
    if (!bounds) return;
    const center = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
    const point = toLogical(event.clientX, event.clientY);
    beginDrag('Rotate layer');
    interaction.current = {
      kind: 'rotate',
      pointerId: event.pointerId,
      layerId: selectedLayerId,
      center,
      startAngle: (Math.atan2(point.y - center.y, point.x - center.x) * 180) / Math.PI,
      startRotation: layer.transform.rotation,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function beginGuideMove(
    event: React.PointerEvent<HTMLDivElement>,
    guide: { id: string; axis: 'x' | 'y' },
  ) {
    event.preventDefault();
    event.stopPropagation();
    if (!artboard) return;
    beginDrag('Move guide');
    interaction.current = {
      kind: 'guide',
      pointerId: event.pointerId,
      guideId: guide.id,
      axis: guide.axis,
      artboardId: artboard.id,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function openContextMenu(event: React.MouseEvent<HTMLDivElement>) {
    event.preventDefault();
    const point = toLogical(event.clientX, event.clientY);
    const hit = hitTest(designDocument, artboard, point.x, point.y);
    if (hit && !store.getState().selectedLayerIds.includes(hit.id)) selectLayer(hit.id);
    setContextMenu({ x: event.clientX, y: event.clientY });
  }

  if (!artboard) {
    return (
      <div className="p-8 text-sm text-[var(--muted-foreground)]">
        No artboard in this document.
      </div>
    );
  }

  const selection = selectionWorldBounds(designDocument, artboard, selectedLayerIds);
  const primarySelection = selection && selectedLayerIds.length === 1 ? selection : null;
  const selectionScreen = selection ? toScreen({ x: selection.x, y: selection.y }) : null;
  const selectedBounds = selectedLayerIds
    .map((id) => ({ id, bounds: layerWorldBounds(designDocument, artboard, id) }))
    .filter((entry): entry is { id: string; bounds: WorldBounds } => entry.bounds !== null);
  const previewWidth = artboard.width * scale;
  const previewHeight = artboard.height * scale;
  const primaryLayer = selectedLayerId ? findLayer(designDocument, selectedLayerId) : null;
  const hasGroupSelected = selectedLayerIds.some(
    (id) => findLayer(designDocument, id)?.type === 'group',
  );
  const topLevelSelection = artboard.layers.filter((layer) => selectedLayerIds.includes(layer.id));

  return (
    <div
      ref={viewportRef}
      className={cn(
        'relative h-full w-full overflow-hidden bg-[var(--editor-canvas)] outline-none',
        spacePressed ? 'cursor-grab' : 'cursor-default',
      )}
      tabIndex={0}
      data-studio-viewport="true"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishInteraction}
      onPointerCancel={finishInteraction}
      onContextMenu={openContextMenu}
      onDoubleClick={(event) => {
        const point = toLogical(event.clientX, event.clientY);
        const hit = hitTest(designDocument, artboard, point.x, point.y);
        if (hit?.type === 'text') {
          selectLayer(hit.id);
          window.setTimeout(() => globalThis.document.getElementById('inspector-text')?.focus(), 0);
        }
      }}
      aria-label={`${artboard.name} canvas`}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`${artboard.name} preview`}
        data-studio-canvas="true"
        data-rendered={renderState === 'ready' ? 'true' : 'false'}
        className="editor-shadow pointer-events-none absolute block rounded-sm"
        style={{ left: camera.x, top: camera.y, width: previewWidth, height: previewHeight }}
      />

      {/* Manual guides */}
      {artboard.guides.map((guide) =>
        guide.axis === 'x' ? (
          <div
            key={guide.id}
            data-studio-guide="true"
            role="separator"
            aria-label="Vertical guide"
            className="bg-[var(--accent)]/70 absolute z-10 w-px cursor-ew-resize"
            style={{
              left: camera.x + guide.position * scale,
              top: camera.y,
              height: previewHeight,
            }}
            onPointerDown={(event) => beginGuideMove(event, guide)}
            onDoubleClick={(event) => {
              event.stopPropagation();
              execute({ type: 'guide.remove', artboardId: artboard.id, guideId: guide.id });
            }}
          />
        ) : (
          <div
            key={guide.id}
            data-studio-guide="true"
            role="separator"
            aria-label="Horizontal guide"
            className="bg-[var(--accent)]/70 absolute z-10 h-px cursor-ns-resize"
            style={{
              left: camera.x,
              top: camera.y + guide.position * scale,
              width: previewWidth,
            }}
            onPointerDown={(event) => beginGuideMove(event, guide)}
            onDoubleClick={(event) => {
              event.stopPropagation();
              execute({ type: 'guide.remove', artboardId: artboard.id, guideId: guide.id });
            }}
          />
        ),
      )}

      {/* Smart alignment guides */}
      {activeGuides.map((guide) => (
        <div
          key={`${guide.axis}-${guide.position}`}
          className="pointer-events-none absolute z-20 bg-[var(--accent)]"
          style={
            guide.axis === 'x'
              ? {
                  left: camera.x + guide.position * scale,
                  top: camera.y,
                  width: 1,
                  height: previewHeight,
                }
              : {
                  left: camera.x,
                  top: camera.y + guide.position * scale,
                  width: previewWidth,
                  height: 1,
                }
          }
        />
      ))}

      {/* Per-layer selection outlines */}
      {selectedBounds.map(({ id, bounds }) => {
        if (selectedLayerIds.length === 1) return null;
        const screen = toScreen({ x: bounds.x, y: bounds.y });
        return (
          <div
            key={id}
            aria-hidden="true"
            className="border-[var(--accent)]/60 pointer-events-none absolute z-10 border"
            style={{
              left: screen.x,
              top: screen.y,
              width: bounds.width * scale,
              height: bounds.height * scale,
              transform: `rotate(${bounds.rotation}deg)`,
              transformOrigin: 'center',
            }}
          />
        );
      })}

      {/* Selection box and handles */}
      {selection && selectionScreen ? (
        <div
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute z-20 border',
            selectedLayerIds.length > 1
              ? 'border-dashed border-[var(--accent)]'
              : 'border-[var(--accent)]',
          )}
          style={{
            left: selectionScreen.x,
            top: selectionScreen.y,
            width: selection.width * scale,
            height: selection.height * scale,
            transform: primarySelection ? `rotate(${primarySelection.rotation}deg)` : undefined,
            transformOrigin: 'center',
            boxShadow: '0 0 0 1px rgba(79,70,229,0.2)',
          }}
        >
          {selectedLayerIds.length === 1 ? (
            <>
              <span className="absolute -top-5 left-0 whitespace-nowrap rounded-sm bg-[var(--accent)] px-1.5 py-0.5 text-[9px] font-medium text-white">
                {primaryLayer?.name}
              </span>
              <div
                data-studio-handle="rotate"
                role="presentation"
                className="pointer-events-auto absolute -top-7 left-1/2 size-2.5 -translate-x-1/2 cursor-grab rounded-full border border-[var(--accent)] bg-white"
                onPointerDown={beginRotate}
              />
              <span className="absolute -top-5 left-1/2 h-3 w-px -translate-x-1/2 bg-[var(--accent)]" />
              {(
                [
                  ['nw', '-top-1 -left-1 cursor-nwse-resize'],
                  ['ne', '-top-1 -right-1 cursor-nesw-resize'],
                  ['sw', '-bottom-1 -left-1 cursor-nesw-resize'],
                  ['se', '-bottom-1 -right-1 cursor-nwse-resize'],
                ] as const
              ).map(([corner, position]) => (
                <div
                  key={corner}
                  data-studio-handle={corner}
                  role="presentation"
                  className={cn(
                    'pointer-events-auto absolute size-2 rounded-[1px] border border-[var(--accent)] bg-white',
                    position,
                  )}
                  onPointerDown={(event) => beginResize(event, corner)}
                />
              ))}
            </>
          ) : null}
        </div>
      ) : null}

      {/* Marquee */}
      {marquee ? (
        <div
          aria-hidden="true"
          className="bg-[var(--accent)]/10 pointer-events-none absolute z-20 border border-[var(--accent)]"
          style={{
            left: camera.x + marquee.x * scale,
            top: camera.y + marquee.y * scale,
            width: marquee.width * scale,
            height: marquee.height * scale,
          }}
        />
      ) : null}

      {renderState === 'loading' ? (
        <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center">
          <span className="flex items-center gap-2 rounded-full bg-[var(--surface)] px-3 py-1.5 text-[11px] font-medium text-[var(--muted-foreground)] shadow-[var(--shadow-md)]">
            <Lens className="size-3 animate-pulse" aria-hidden />
            Rendering
          </span>
        </div>
      ) : null}
      {renderState === 'error' ? (
        <div className="bg-[var(--danger-soft)]/90 pointer-events-none absolute inset-0 z-20 grid place-items-center p-4 text-center">
          <p className="max-w-52 text-xs leading-5 text-[var(--danger)]">{error}</p>
        </div>
      ) : null}

      <StudioRulers
        artboard={artboard}
        scale={scale}
        camera={camera}
        size={viewportSize}
        onAddGuide={(axis, position) => {
          const guideId = `guide_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
          execute({ type: 'guide.add', artboardId: artboard.id, guideId, axis, position });
        }}
      />

      <div className="bg-[var(--surface)]/90 pointer-events-none absolute bottom-2 left-3 z-30 rounded-full border border-[var(--border)] px-2 py-0.5 font-mono text-[9px] text-[var(--muted-foreground)] shadow-[var(--shadow-sm)]">
        {Math.round(scale * 100)}% · {Math.round(camera.x)},{Math.round(camera.y)}
      </div>

      {contextMenu ? (
        <div
          data-studio-menu="true"
          role="menu"
          className="fixed z-[80] min-w-52 rounded-lg border border-[var(--border)] bg-[var(--surface-overlay)] p-1 text-[var(--foreground)] shadow-[var(--shadow-lg)]"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => setContextMenu(null)}
          onContextMenu={(event) => event.preventDefault()}
        >
          <MenuAction
            icon={Copy}
            label="Copy"
            shortcut="⌘C"
            disabled={selectedLayerIds.length === 0}
            onClick={() => copySelected()}
          />
          <MenuAction
            icon={Clipboard}
            label="Paste"
            shortcut="⌘V"
            disabled={clipboardCount === 0}
            onClick={() => pasteClipboard()}
          />
          <MenuAction
            icon={CopyPlus}
            label="Duplicate"
            shortcut="⌘D"
            disabled={selectedLayerIds.length === 0}
            onClick={() => duplicateSelected()}
          />
          <MenuAction
            icon={Trash2}
            label="Delete"
            shortcut="⌫"
            disabled={selectedLayerIds.length === 0}
            onClick={() => deleteSelected()}
          />
          <div className="my-1 h-px bg-[var(--border)]" />
          <MenuAction
            icon={GroupIcon}
            label="Group"
            shortcut="⌘G"
            disabled={topLevelSelection.length < 2}
            onClick={() => groupSelected()}
          />
          <MenuAction
            icon={Ungroup}
            label="Ungroup"
            shortcut="⇧⌘G"
            disabled={!hasGroupSelected}
            onClick={() => ungroupSelected()}
          />
          {selectedLayerId ? (
            <>
              <MenuAction
                icon={ArrowUp}
                label="Bring forward"
                onClick={() => reorderLayer(selectedLayerId, 'up')}
              />
              <MenuAction
                icon={ArrowDown}
                label="Send backward"
                onClick={() => reorderLayer(selectedLayerId, 'down')}
              />
              <div className="my-1 h-px bg-[var(--border)]" />
              <MenuAction
                icon={primaryLayer?.visible ? EyeOff : Eye}
                label={primaryLayer?.visible ? 'Hide layer' : 'Show layer'}
                onClick={() =>
                  primaryLayer &&
                  execute({
                    type: 'layer.visibility.set',
                    layerId: primaryLayer.id,
                    visible: !primaryLayer.visible,
                  })
                }
              />
              <MenuAction
                icon={primaryLayer?.locked ? LockOpen : Lock}
                label={primaryLayer?.locked ? 'Unlock layer' : 'Lock layer'}
                onClick={() =>
                  primaryLayer &&
                  execute({
                    type: 'layer.locked.set',
                    layerId: primaryLayer.id,
                    locked: !primaryLayer.locked,
                  })
                }
              />
            </>
          ) : null}
          <div className="my-1 h-px bg-[var(--border)]" />
          <MenuAction
            icon={Layers3}
            label="Select all"
            shortcut="⌘A"
            onClick={() => selectLayers(artboard.layers.map((layer) => layer.id))}
          />
        </div>
      ) : null}
    </div>
  );
}

function MenuAction({
  icon: Icon,
  label,
  shortcut,
  disabled,
  onClick,
}: {
  icon: typeof Copy;
  label: string;
  shortcut?: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={onClick}
      className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs outline-none hover:bg-[var(--surface-muted)] focus-visible:bg-[var(--surface-muted)] disabled:pointer-events-none disabled:opacity-40"
    >
      <Icon aria-hidden className="size-3.5 text-[var(--muted-foreground)]" />
      <span className="flex-1">{label}</span>
      {shortcut ? (
        <span className="font-mono text-[9px] text-[var(--subtle-foreground)]">{shortcut}</span>
      ) : null}
    </button>
  );
}
