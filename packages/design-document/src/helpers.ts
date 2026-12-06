import {
  SCHEMA_VERSION,
  type Artboard,
  type DesignDocument,
  type Layer,
  type LocalizationConfig,
  type Paint,
  type ShapeLayer,
  type TextLayer,
} from './schema';

export function createId(prefix: string): string {
  const random =
    typeof globalThis.crypto !== 'undefined' && 'randomUUID' in globalThis.crypto
      ? globalThis.crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${random.replace(/-/g, '').slice(0, 24)}`;
}

export function solid(color: string) {
  return { type: 'solid' as const, color };
}

/** Fresh default localization settings for document literals and new projects. */
export function createLocalizationConfig(): LocalizationConfig {
  return { sourceLocale: 'en-US', locales: [], glossary: [], fallback: 'source' };
}

export function linearGradient(
  from: [number, number],
  to: [number, number],
  stops: { offset: number; color: string }[],
) {
  return { type: 'linear-gradient' as const, from, to, stops };
}

export function radialGradient(
  center: [number, number],
  radius: number,
  stops: { offset: number; color: string }[],
) {
  return { type: 'radial-gradient' as const, center, radius, stops };
}

export function meshGradient(
  background: string,
  points: { x: number; y: number; color: string; radius?: number }[],
): Paint {
  return {
    type: 'mesh-gradient',
    background,
    points: points.map((point) => ({ ...point, radius: point.radius ?? 0.6 })),
  };
}

export function patternPaint(input: {
  kind: 'dots' | 'grid' | 'diagonal' | 'cross';
  background: string;
  color: string;
  size?: number;
  spacing?: number;
  thickness?: number;
  opacity?: number;
}): Paint {
  return {
    type: 'pattern',
    kind: input.kind,
    background: input.background,
    color: input.color,
    size: input.size ?? 12,
    spacing: input.spacing ?? 48,
    thickness: input.thickness ?? 2,
    opacity: input.opacity ?? 0.4,
  };
}

export function walkLayers(
  layers: readonly Layer[],
  visit: (layer: Layer, parent: Layer | undefined) => void,
  parent?: Layer,
): void {
  for (const layer of layers) {
    visit(layer, parent);
    if (layer.type === 'group') {
      walkLayers(layer.children, visit, layer);
    }
  }
}

export function findLayer(document: DesignDocument, layerId: string): Layer | undefined {
  let found: Layer | undefined;
  const inspect = (layer: Layer) => {
    if (found) return;
    if (layer.id === layerId) {
      found = layer;
      return;
    }
    if (layer.type === 'group') {
      layer.children.forEach(inspect);
    }
  };
  document.sharedLayers.forEach(inspect);
  for (const artboard of document.artboards) {
    artboard.layers.forEach(inspect);
    if (found) break;
  }
  return found;
}

export function findArtboard(document: DesignDocument, artboardId: string): Artboard | undefined {
  return document.artboards.find((artboard) => artboard.id === artboardId);
}

export function findTextLayer(document: DesignDocument, layerId: string): TextLayer | undefined {
  const layer = findLayer(document, layerId);
  return layer?.type === 'text' ? layer : undefined;
}

export function countLayers(layers: readonly Layer[]): number {
  let total = 0;
  walkLayers(layers, (layer) => {
    total += 1;
    if (layer.type === 'group' && layer.children.length > 0) {
      // children counted by the recursive walk
    }
  });
  return total;
}

export function collectAssetIds(document: DesignDocument): string[] {
  const ids = new Set<string>();
  walkLayers(document.sharedLayers, (layer) => {
    if (layer.type === 'image') ids.add(layer.assetId);
    if (layer.type === 'device') ids.add(layer.captureAssetId);
    if (layer.type === 'callout' && layer.sourceAssetId) ids.add(layer.sourceAssetId);
  });
  for (const artboard of document.artboards) {
    walkLayers(artboard.layers, (layer) => {
      if (layer.type === 'image') ids.add(layer.assetId);
      if (layer.type === 'device') ids.add(layer.captureAssetId);
      if (layer.type === 'callout' && layer.sourceAssetId) ids.add(layer.sourceAssetId);
    });
  }
  for (const slot of document.captureSlots) {
    slot.assetIds.forEach((id) => ids.add(id));
  }
  return [...ids].sort();
}

export function collectFontRequirements(
  document: DesignDocument,
): { family: string; weight: number }[] {
  const fonts = new Map<string, { family: string; weight: number }>();
  const add = (layer: Layer) => {
    if (layer.type === 'text') {
      fonts.set(`${layer.fontFamily}:${layer.fontWeight}`, {
        family: layer.fontFamily,
        weight: layer.fontWeight,
      });
    }
    if (layer.type === 'group') layer.children.forEach(add);
  };
  document.sharedLayers.forEach(add);
  document.artboards.forEach((artboard) => artboard.layers.forEach(add));
  return [...fonts.values()].sort((a, b) =>
    a.family === b.family ? a.weight - b.weight : a.family.localeCompare(b.family),
  );
}

export function createEmptyDocument(name = 'Untitled screenshot'): DesignDocument {
  const width = 1290;
  const height = 2796;
  return {
    schemaVersion: SCHEMA_VERSION,
    id: createId('doc'),
    revision: 0,
    name,
    artboards: [
      {
        id: createId('ab'),
        name: 'Screenshot 1',
        width,
        height,
        background: solid('#0B1020'),
        layers: [],
        guides: [],
      },
    ],
    sharedLayers: [],
    tokens: { colors: {}, typography: {}, radius: {}, gradients: {}, styles: {} },
    localization: createLocalizationConfig(),
    captureSlots: [],
    strings: [],
    variants: [],
    metadata: { fixture: false },
  };
}

export function makeShape(
  id: string,
  name: string,
  props: Partial<Omit<ShapeLayer, 'id' | 'name' | 'type'>> & Pick<ShapeLayer, 'width' | 'height'>,
): ShapeLayer {
  return {
    id,
    name,
    type: 'shape',
    shape: 'rect',
    visible: true,
    locked: false,
    opacity: 1,
    panorama: false,
    transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
    fill: solid('#FFFFFF'),
    radius: 0,
    ...props,
  };
}

export function makeText(
  id: string,
  name: string,
  props: Partial<Omit<TextLayer, 'id' | 'name' | 'type'>> & Pick<TextLayer, 'text' | 'width'>,
): TextLayer {
  return {
    id,
    name,
    type: 'text',
    visible: true,
    locked: false,
    opacity: 1,
    panorama: false,
    transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
    fontFamily: 'Inter',
    fontWeight: 600,
    fontSize: 64,
    lineHeight: 1.15,
    letterSpacing: 0,
    color: '#FFFFFF',
    align: 'start',
    direction: 'auto',
    overflow: 'visible',
    padding: 0,
    ...props,
  };
}

export function createArtboard(
  input: {
    name?: string;
    kind?: Artboard['kind'];
    width?: number;
    height?: number;
    background?: Artboard['background'];
    panorama?: Artboard['panorama'];
  } = {},
): Artboard {
  return {
    id: createId('ab'),
    name: input.name ?? 'Screenshot',
    ...(input.kind ? { kind: input.kind } : {}),
    width: input.width ?? 1290,
    height: input.height ?? 2796,
    background: input.background ?? solid('#0B1020'),
    layers: [],
    guides: [],
    ...(input.panorama ? { panorama: input.panorama } : {}),
  };
}

/** Google Play feature graphic: 1024×500, no alpha, dedicated artboard kind. */
export const FEATURE_GRAPHIC_WIDTH = 1024;
export const FEATURE_GRAPHIC_HEIGHT = 500;

export function createFeatureGraphicArtboard(
  background: Artboard['background'] = solid('#0B1020'),
): Artboard {
  return createArtboard({
    kind: 'feature-graphic',
    name: 'Feature graphic',
    width: FEATURE_GRAPHIC_WIDTH,
    height: FEATURE_GRAPHIC_HEIGHT,
    background,
  });
}

export function isFeatureGraphicArtboard(artboard: Artboard): boolean {
  return artboard.kind === 'feature-graphic';
}

/** The left edge of an artboard inside the shared panorama coordinate space. */
export function artboardPanoramaOffset(artboard: Artboard): number {
  if (!artboard.panorama) return 0;
  return artboard.panorama.offset ?? artboard.panorama.sliceIndex * artboard.panorama.sliceWidth;
}

/**
 * Bounding box of all panorama slices. Non-panorama documents return null so
 * callers can keep the normal single-artboard coordinate space.
 */
export function panoramaSpan(
  document: DesignDocument,
): { width: number; height: number; slices: number } | null {
  const slices = document.artboards.filter((artboard) => artboard.panorama);
  if (slices.length === 0) return null;
  let width = 0;
  let height = 0;
  for (const artboard of slices) {
    width = Math.max(width, artboardPanoramaOffset(artboard) + artboard.width);
    height = Math.max(height, artboard.height);
  }
  return { width, height, slices: slices.length };
}
