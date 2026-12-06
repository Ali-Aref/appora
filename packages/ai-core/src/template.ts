import {
  createId,
  makeShape,
  makeText,
  meshGradient,
  patternPaint,
  type Artboard,
  type DesignDocument,
  type Layer,
  type Paint,
} from '@appora/design-document';
import { derivePalette, type DerivedPalette } from './palette';
import type { PaletteColor } from './schemas';
import type { BackgroundRequest, TemplateRequest } from './schemas';

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function reIdLayers(layers: readonly Layer[], idMap: Map<string, string>): Layer[] {
  return layers.map((layer) => {
    const next = deepClone(layer) as Layer;
    next.id = createId('layer');
    idMap.set(layer.id, next.id);
    if (next.type === 'group' && layer.type === 'group') {
      next.children = reIdLayers(layer.children, idMap);
    }
    return next;
  });
}

function fixCalloutReferences(layers: Layer[], idMap: Map<string, string>): void {
  for (const layer of layers) {
    if (layer.type === 'callout' && layer.sourceLayerId) {
      layer.sourceLayerId = idMap.get(layer.sourceLayerId) ?? layer.sourceLayerId;
    }
    if (layer.type === 'group') fixCalloutReferences(layer.children, idMap);
  }
}

function documentColors(document: DesignDocument): PaletteColor[] {
  const colors = Object.values(document.tokens.colors).filter((color) =>
    /^#[0-9a-fA-F]{6}$/.test(color),
  );
  const fallback = ['#0B1020', '#6366F1', '#22D3EE', '#F8FAFC'];
  return [...new Set([...colors, ...fallback])]
    .slice(0, 8)
    .map((hex, index) => ({ hex: hex.toUpperCase(), weight: 1 / (index + 1) }));
}

function alternativePaint(style: TemplateRequest['style'], palette: DerivedPalette): Paint {
  if (style === 'minimal') {
    return { type: 'solid', color: palette.background };
  }
  if (style === 'editorial') {
    return patternPaint({
      kind: 'grid',
      background: palette.background,
      color: palette.accent,
      size: 4,
      spacing: 64,
      thickness: 1,
      opacity: 0.22,
    });
  }
  if (style === 'gradient') {
    return {
      type: 'linear-gradient',
      from: [0, 0],
      to: [1, 1],
      stops: [
        { offset: 0, color: palette.background },
        { offset: 1, color: palette.accent2 },
      ],
    };
  }
  if (style === 'playful') {
    return patternPaint({
      kind: 'dots',
      background: palette.background,
      color: palette.accent,
      size: 10,
      spacing: 56,
      thickness: 2,
      opacity: 0.35,
    });
  }
  return meshGradient(palette.background, [
    { x: 0.18, y: 0.12, color: palette.accent, radius: 0.75 },
    { x: 0.88, y: 0.26, color: palette.accent2, radius: 0.65 },
    { x: 0.5, y: 0.95, color: palette.surface, radius: 0.9 },
  ]);
}

/**
 * Builds a new artboard proposal from a real artboard. Captures, layers and
 * bindings are copied; only decoration and copy placement change. The caller
 * previews the result and decides whether to add it to the document.
 */
export function proposeTemplateAlternative(
  document: DesignDocument,
  request: TemplateRequest,
): { document: DesignDocument; artboardId: string; changes: string[] } {
  const source = document.artboards.find((artboard) => artboard.id === request.artboardId);
  if (!source) throw new Error('The selected artboard no longer exists.');
  const palette = derivePalette(documentColors(document));
  const next = deepClone(document);
  const nextArtboard: Artboard = deepClone(source);
  nextArtboard.id = createId('ab');
  nextArtboard.name = `${source.name} · ${request.style} alternative`.slice(0, 200);
  nextArtboard.background = alternativePaint(request.style, palette);
  nextArtboard.backgroundProvenance = {
    source: 'ai',
    provider: 'appora-local',
    model: 'layout-alternative-v1',
    generatedAt: new Date().toISOString(),
    license: 'original-generated',
  };

  const idMap = new Map<string, string>();
  nextArtboard.layers = reIdLayers(nextArtboard.layers, idMap);
  fixCalloutReferences(nextArtboard.layers, idMap);

  const decorative = makeShape(createId('layer'), 'Generated accent', {
    width: Math.round(nextArtboard.width * 0.42),
    height: Math.round(nextArtboard.width * 0.42),
    radius: Math.round(nextArtboard.width * 0.12),
    fill: {
      type: 'linear-gradient',
      from: [0, 0],
      to: [1, 1],
      stops: [
        { offset: 0, color: palette.accent },
        { offset: 1, color: palette.accent2 },
      ],
    },
    transform: {
      x: Math.round(nextArtboard.width * 0.54),
      y: Math.round(nextArtboard.height * 0.04),
      rotation: -12,
      scaleX: 1,
      scaleY: 1,
    },
    opacity: 0.85,
    provenance: {
      source: 'ai',
      provider: 'appora-local',
      model: 'layout-alternative-v1',
      generatedAt: new Date().toISOString(),
    },
  });
  nextArtboard.layers.unshift(decorative);

  let headlineLayer = nextArtboard.layers.find(
    (layer): layer is Extract<Layer, { type: 'text' }> => layer.type === 'text',
  );
  if (request.headline) {
    if (headlineLayer) {
      headlineLayer.text = request.headline;
    } else {
      headlineLayer = makeText(createId('layer'), 'Generated headline', {
        text: request.headline,
        width: Math.round(nextArtboard.width * 0.8),
        fontSize: Math.round(nextArtboard.width * 0.075),
        color: palette.text,
        transform: {
          x: Math.round(nextArtboard.width * 0.1),
          y: Math.round(nextArtboard.height * 0.62),
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
        },
        provenance: {
          source: 'ai',
          provider: 'appora-local',
          model: 'layout-alternative-v1',
          generatedAt: new Date().toISOString(),
        },
      });
      nextArtboard.layers.push(headlineLayer);
    }
    headlineLayer.color = palette.text;
  }

  if (headlineLayer) {
    headlineLayer.color =
      headlineLayer.color === '#FFFFFF' || headlineLayer.color === '#0B1020'
        ? palette.text
        : headlineLayer.color;
  }

  const changes = [
    `Added a new ${request.style} artboard and kept the original touches.`,
    'Reused every real capture, device frame and image binding.',
    'Added an original generated accent shape with AI provenance.',
    request.headline
      ? `Updated the first headline to “${request.headline}”.`
      : 'Left the authored copy intact for review.',
  ];

  next.artboards.push(nextArtboard);
  const sourceSlots = next.captureSlots.filter((slot) => slot.artboardId === source.id);
  for (const slot of sourceSlots) {
    next.captureSlots.push({
      ...deepClone(slot),
      id: createId('slot'),
      artboardId: nextArtboard.id,
      name: `${slot.name} · ${request.style}`.slice(0, 120),
    });
  }
  return { document: next, artboardId: nextArtboard.id, changes };
}

function seededRandom(seed: number): () => number {
  let state = seed || 1;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    return state / 4_294_967_296;
  };
}

export function generateDecorativeBackground(request: BackgroundRequest): Paint {
  const palette = derivePalette(request.colors);
  const random = seededRandom(request.seed ?? 20261201);
  if (request.style === 'pattern') {
    return patternPaint({
      kind: random() > 0.5 ? 'dots' : 'diagonal',
      background: palette.background,
      color: palette.accent,
      size: 8 + Math.round(random() * 14),
      spacing: 40 + Math.round(random() * 40),
      thickness: 1 + Math.round(random() * 2),
      opacity: 0.18 + random() * 0.25,
    });
  }
  const colors = [palette.accent, palette.accent2, palette.surface, palette.background];
  const points = Array.from({ length: request.style === 'aurora' ? 6 : 4 }, (_, index) => ({
    x: 0.08 + random() * 0.84,
    y: index === 0 ? 0.06 : 0.1 + random() * 0.8,
    color: colors[index % colors.length]!,
    radius: 0.35 + random() * 0.55,
  }));
  return meshGradient(palette.background, points);
}
