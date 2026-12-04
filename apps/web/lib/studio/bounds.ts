import {
  artboardPanoramaOffset,
  type Artboard,
  type DesignDocument,
  type Layer,
} from '@appora/design-document';
import { deviceBodyHeight, getDeviceFrame } from '@appora/device-library';

export type LayerBounds = {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
};

export type WorldBounds = {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
};

export type Rect = { x: number; y: number; width: number; height: number };

export type SnapGuide = { axis: 'x' | 'y'; position: number };

export function layerBounds(layer: Layer): LayerBounds {
  let width = 0;
  let height = 0;
  switch (layer.type) {
    case 'shape':
    case 'image':
      width = layer.width;
      height = layer.height;
      break;
    case 'text':
      width = layer.width;
      height = layer.height ?? layer.fontSize * layer.lineHeight * 2;
      break;
    case 'device': {
      const frame = getDeviceFrame(layer.deviceId, layer.deviceVersion);
      width = layer.width;
      height = frame ? deviceBodyHeight(frame, layer.width) : layer.width * 2;
      break;
    }
    case 'group':
      width = layer.width;
      height = layer.height;
      break;
  }
  return {
    x: layer.transform.x,
    y: layer.transform.y,
    width,
    height,
    rotation: layer.transform.rotation,
    scaleX: layer.transform.scaleX,
    scaleY: layer.transform.scaleY,
  };
}

export function layerContains(layer: Layer, x: number, y: number): boolean {
  if (!layer.visible) return false;
  return rectContainsRotated(layerBounds(layer), x, y);
}

function rectContainsRotated(bounds: LayerBounds, x: number, y: number): boolean {
  const radians = (-bounds.rotation * Math.PI) / 180;
  const centerX = bounds.x + (bounds.width * bounds.scaleX) / 2;
  const centerY = bounds.y + (bounds.height * bounds.scaleY) / 2;
  const dx = x - centerX;
  const dy = y - centerY;
  const localX =
    dx * Math.cos(radians) - dy * Math.sin(radians) + (bounds.width * bounds.scaleX) / 2;
  const localY =
    dx * Math.sin(radians) + dy * Math.cos(radians) + (bounds.height * bounds.scaleY) / 2;
  return (
    localX >= 0 &&
    localY >= 0 &&
    localX <= bounds.width * bounds.scaleX &&
    localY <= bounds.height * bounds.scaleY
  );
}

type Traversal = {
  layer: Layer;
  world: WorldBounds;
  parent: Layer | null;
};

function walkWorld(
  layers: readonly Layer[],
  offsetX: number,
  offsetY: number,
  parent: Layer | null,
  visit: (entry: Traversal) => void,
  panoramaOffset = 0,
): void {
  for (const layer of layers) {
    const world: WorldBounds = {
      x: offsetX + layer.transform.x + (parent === null && layer.panorama ? panoramaOffset : 0),
      y: offsetY + layer.transform.y,
      width: layerBounds(layer).width * layer.transform.scaleX,
      height: layerBounds(layer).height * layer.transform.scaleY,
      rotation: layer.transform.rotation,
    };
    visit({ layer, world, parent });
    if (layer.type === 'group') {
      walkWorld(layer.children, world.x, world.y, layer, visit);
    }
  }
}

export function layerWorldBounds(
  document: DesignDocument,
  artboard: Artboard | undefined,
  layerId: string,
): WorldBounds | null {
  let found: WorldBounds | null = null;
  const sharedOffset = artboard?.panorama ? -artboardPanoramaOffset(artboard) : 0;
  walkWorld(
    document.sharedLayers,
    0,
    0,
    null,
    (entry) => {
      if (found) return;
      if (entry.layer.id === layerId) found = entry.world;
    },
    sharedOffset,
  );
  if (found) return found;
  if (!artboard) return null;
  walkWorld(artboard.layers, 0, 0, null, (entry) => {
    if (found) return;
    if (entry.layer.id === layerId) found = entry.world;
  });
  return found;
}

export function selectionWorldBounds(
  document: DesignDocument,
  artboard: Artboard | undefined,
  layerIds: readonly string[],
): WorldBounds | null {
  if (layerIds.length === 0) return null;
  const boxes = layerIds
    .map((id) => layerWorldBounds(document, artboard, id))
    .filter((box): box is WorldBounds => box !== null);
  if (boxes.length === 0) return null;
  const left = Math.min(...boxes.map((box) => box.x));
  const top = Math.min(...boxes.map((box) => box.y));
  const right = Math.max(...boxes.map((box) => box.x + box.width));
  const bottom = Math.max(...boxes.map((box) => box.y + box.height));
  return {
    x: left,
    y: top,
    width: right - left,
    height: bottom - top,
    rotation: boxes.length === 1 ? boxes[0]!.rotation : 0,
  };
}

export function topLevelSelectedLayers(
  artboard: Artboard | undefined,
  layerIds: readonly string[],
): Layer[] {
  if (!artboard) return [];
  const wanted = new Set(layerIds);
  return artboard.layers.filter((layer) => wanted.has(layer.id));
}

export function hitTest(
  document: DesignDocument,
  artboard: Artboard | undefined,
  x: number,
  y: number,
): Layer | null {
  if (!artboard) return null;

  const inspect = (
    layers: readonly Layer[],
    offsetX: number,
    offsetY: number,
    panoramaOffset = 0,
  ): Layer | null => {
    for (let index = layers.length - 1; index >= 0; index -= 1) {
      const layer = layers[index]!;
      if (!layer.visible) continue;
      const worldX = offsetX + layer.transform.x + (layer.panorama ? panoramaOffset : 0);
      const worldY = offsetY + layer.transform.y;
      if (layer.type === 'group') {
        const child = inspect(layer.children, worldX, worldY);
        if (child) return child;
      }
      const bounds = layerBounds(layer);
      if (rectContainsRotated({ ...bounds, x: worldX, y: worldY }, x, y)) {
        return layer;
      }
    }
    return null;
  };

  const artboardHit = inspect(artboard.layers, 0, 0);
  if (artboardHit) return artboardHit;
  const sharedOffset = artboard.panorama ? -artboardPanoramaOffset(artboard) : 0;
  return inspect(document.sharedLayers, 0, 0, sharedOffset);
}

export function rectsIntersect(a: Rect, b: Rect): boolean {
  return !(
    a.x + a.width <= b.x ||
    b.x + b.width <= a.x ||
    a.y + a.height <= b.y ||
    b.y + b.height <= a.y
  );
}

export function layersInMarquee(
  document: DesignDocument,
  artboard: Artboard | undefined,
  marquee: Rect,
): string[] {
  if (!artboard) return [];
  // Marquee selects top-level layers (groups as a unit). Nested layers remain
  // selectable from the layer tree or by shift-clicking the canvas.
  const candidates = [...artboard.layers, ...document.sharedLayers];
  return candidates
    .filter((layer) => {
      if (!layer.visible) return false;
      const bounds = layerWorldBounds(document, artboard, layer.id);
      return bounds ? rectsIntersect(bounds, marquee) : false;
    })
    .map((layer) => layer.id);
}

export type SnapTargets = {
  x: number[];
  y: number[];
};

export function buildSnapTargets(
  document: DesignDocument,
  artboard: Artboard | undefined,
  excludeIds: readonly string[],
): SnapTargets {
  if (!artboard) return { x: [], y: [] };
  const excluded = new Set(excludeIds);
  const x = [0, artboard.width / 2, artboard.width];
  const y = [0, artboard.height / 2, artboard.height];
  for (const guide of artboard.guides) {
    if (guide.axis === 'x') x.push(guide.position);
    else y.push(guide.position);
  }
  walkWorld(artboard.layers, 0, 0, null, (entry) => {
    if (excluded.has(entry.layer.id) || !entry.layer.visible) return;
    x.push(entry.world.x, entry.world.x + entry.world.width / 2, entry.world.x + entry.world.width);
    y.push(
      entry.world.y,
      entry.world.y + entry.world.height / 2,
      entry.world.y + entry.world.height,
    );
  });
  return { x, y };
}

export function snapRect(
  rect: Rect,
  delta: { dx: number; dy: number },
  targets: SnapTargets,
  threshold: number,
): { dx: number; dy: number; guides: SnapGuide[] } {
  const moving = {
    x: rect.x + delta.dx,
    y: rect.y + delta.dy,
    width: rect.width,
    height: rect.height,
  };
  const edgesX = [moving.x, moving.x + moving.width / 2, moving.x + moving.width];
  const edgesY = [moving.y, moving.y + moving.height / 2, moving.y + moving.height];
  let bestX: { diff: number; position: number } | null = null;
  let bestY: { diff: number; position: number } | null = null;

  for (const target of targets.x) {
    for (const edge of edgesX) {
      const diff = target - edge;
      if (Math.abs(diff) <= threshold && (!bestX || Math.abs(diff) < Math.abs(bestX.diff))) {
        bestX = { diff, position: target };
      }
    }
  }
  for (const target of targets.y) {
    for (const edge of edgesY) {
      const diff = target - edge;
      if (Math.abs(diff) <= threshold && (!bestY || Math.abs(diff) < Math.abs(bestY.diff))) {
        bestY = { diff, position: target };
      }
    }
  }

  const guides: SnapGuide[] = [];
  if (bestX) guides.push({ axis: 'x', position: bestX.position });
  if (bestY) guides.push({ axis: 'y', position: bestY.position });
  return {
    dx: delta.dx + (bestX?.diff ?? 0),
    dy: delta.dy + (bestY?.diff ?? 0),
    guides,
  };
}

export type AlignMode = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom';

export function alignOffsets(
  document: DesignDocument,
  artboard: Artboard | undefined,
  layerIds: readonly string[],
  mode: AlignMode,
  target: Rect,
): { layerId: string; dx: number; dy: number }[] {
  return layerIds
    .map((layerId) => {
      const bounds = layerWorldBounds(document, artboard, layerId);
      if (!bounds) return null;
      let dx = 0;
      let dy = 0;
      switch (mode) {
        case 'left':
          dx = target.x - bounds.x;
          break;
        case 'center':
          dx = target.x + target.width / 2 - (bounds.x + bounds.width / 2);
          break;
        case 'right':
          dx = target.x + target.width - (bounds.x + bounds.width);
          break;
        case 'top':
          dy = target.y - bounds.y;
          break;
        case 'middle':
          dy = target.y + target.height / 2 - (bounds.y + bounds.height / 2);
          break;
        case 'bottom':
          dy = target.y + target.height - (bounds.y + bounds.height);
          break;
      }
      return { layerId, dx, dy };
    })
    .filter((entry): entry is { layerId: string; dx: number; dy: number } => entry !== null);
}

export function distributeOffsets(
  document: DesignDocument,
  artboard: Artboard | undefined,
  layerIds: readonly string[],
  axis: 'horizontal' | 'vertical',
): { layerId: string; dx: number; dy: number }[] {
  if (layerIds.length < 3) return [];
  const entries = layerIds
    .map((layerId) => {
      const bounds = layerWorldBounds(document, artboard, layerId);
      return bounds ? { layerId, bounds } : null;
    })
    .filter((entry): entry is { layerId: string; bounds: WorldBounds } => entry !== null)
    .sort((a, b) => (axis === 'horizontal' ? a.bounds.x - b.bounds.x : a.bounds.y - b.bounds.y));
  if (entries.length < 3) return [];
  const start = axis === 'horizontal' ? entries[0]!.bounds.x : entries[0]!.bounds.y;
  const last = entries.at(-1)!;
  const end =
    axis === 'horizontal' ? last.bounds.x + last.bounds.width : last.bounds.y + last.bounds.height;
  const total = entries.reduce(
    (sum, entry) => sum + (axis === 'horizontal' ? entry.bounds.width : entry.bounds.height),
    0,
  );
  const gap = (end - start - total) / (entries.length - 1);
  let cursor = start;
  return entries.map((entry) => {
    const current = axis === 'horizontal' ? entry.bounds.x : entry.bounds.y;
    const delta = cursor - current;
    cursor += (axis === 'horizontal' ? entry.bounds.width : entry.bounds.height) + gap;
    return {
      layerId: entry.layerId,
      dx: axis === 'horizontal' ? delta : 0,
      dy: axis === 'horizontal' ? 0 : delta,
    };
  });
}
