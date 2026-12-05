import type { BrandTokens, DesignDocument, Layer, Paint, TokenBinding } from './schema';
import { solid } from './helpers';

export type TokenApplyResult = {
  document: DesignDocument;
  /** Layers whose bound properties were updated. */
  layersChanged: number;
  /** Artboards whose background token was applied. */
  artboardsChanged: number;
  /** Bindings that reference a missing token; they are left untouched. */
  missingTokens: string[];
};

/** Resolve a fill binding to either a named gradient or a solid colour token. */
export function resolveFillToken(tokens: BrandTokens, key: string): Paint | undefined {
  const gradient = tokens.gradients[key];
  if (gradient) return structuredClone(gradient);
  const color = tokens.colors[key];
  return color ? solid(color) : undefined;
}

function applyBindingsToLayer(layer: Layer, tokens: BrandTokens, missing: Set<string>): boolean {
  let changed = false;
  const bindings: TokenBinding | undefined = layer.bindings;

  if (bindings) {
    if (bindings.fill && layer.type === 'shape') {
      const fill = resolveFillToken(tokens, bindings.fill);
      if (fill) {
        layer.fill = fill;
        changed = true;
      } else {
        missing.add(`fill:${bindings.fill}`);
      }
    }

    if (bindings.color && layer.type === 'text') {
      const color = tokens.colors[bindings.color];
      if (color) {
        layer.color = color;
        changed = true;
      } else {
        missing.add(`color:${bindings.color}`);
      }
    }

    if (bindings.typography && layer.type === 'text') {
      const typography = tokens.typography[bindings.typography];
      if (typography) {
        layer.fontFamily = typography.family;
        layer.fontWeight = typography.weight;
        layer.fontSize = typography.size;
        layer.lineHeight = typography.lineHeight;
        changed = true;
      } else {
        missing.add(`typography:${bindings.typography}`);
      }
    }

    if (bindings.radius) {
      const radius = tokens.radius[bindings.radius];
      if (radius !== undefined && (layer.type === 'shape' || layer.type === 'image')) {
        layer.radius = radius;
        changed = true;
      } else if (radius === undefined) {
        missing.add(`radius:${bindings.radius}`);
      }
    }
  }

  if (layer.type === 'group') {
    for (const child of layer.children) {
      if (applyBindingsToLayer(child, tokens, missing)) changed = true;
    }
  }

  return changed;
}

/**
 * Applies brand tokens to every explicitly bound layer/artboard. Unbound
 * properties are never touched, which is what preserves deliberate local
 * overrides across palette changes.
 */
export function applyBrandTokens(document: DesignDocument, tokens: BrandTokens): TokenApplyResult {
  const next = structuredClone(document);
  const missing = new Set<string>();
  let layersChanged = 0;
  let artboardsChanged = 0;

  const walk = (layers: Layer[]) => {
    for (const layer of layers) {
      if (applyBindingsToLayer(layer, tokens, missing)) layersChanged += 1;
    }
  };

  walk(next.sharedLayers);
  for (const artboard of next.artboards) {
    walk(artboard.layers);
    if (artboard.backgroundToken) {
      const paint = resolveFillToken(tokens, artboard.backgroundToken);
      if (paint) {
        artboard.background = paint;
        artboardsChanged += 1;
      } else {
        missing.add(`background:${artboard.backgroundToken}`);
      }
    }
  }

  return {
    document: next,
    layersChanged,
    artboardsChanged,
    missingTokens: [...missing].sort(),
  };
}

/** Counts bindings by kind without applying anything; useful for previews. */
export function summarizeTokenBindings(document: DesignDocument): {
  layers: number;
  artboards: number;
  properties: number;
} {
  let layers = 0;
  let properties = 0;
  const inspect = (layer: Layer) => {
    if (layer.bindings) {
      const count = Object.values(layer.bindings).filter(Boolean).length;
      if (count > 0) {
        layers += 1;
        properties += count;
      }
    }
    if (layer.type === 'group') layer.children.forEach(inspect);
  };
  document.sharedLayers.forEach(inspect);
  let artboards = 0;
  for (const artboard of document.artboards) {
    artboard.layers.forEach(inspect);
    if (artboard.backgroundToken) artboards += 1;
  }
  return { layers, artboards, properties };
}
