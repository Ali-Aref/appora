import type {
  Artboard,
  DesignDocument,
  GroupLayer,
  Layer,
  ResponsiveLayout,
  TextLayer,
} from '@appora/design-document';

export type LayoutSize = { width: number; height: number };

export type LayoutWarning = {
  code: 'TEXT_DOES_NOT_FIT';
  layerId: string;
  message: string;
};

export type LayoutResolution = {
  artboard: Artboard;
  warnings: LayoutWarning[];
};

const DEFAULT_HORIZONTAL: NonNullable<ResponsiveLayout['horizontal']> = 'left';
const DEFAULT_VERTICAL: NonNullable<ResponsiveLayout['vertical']> = 'top';

function clamp(value: number, min?: number, max?: number): number {
  let result = value;
  if (min !== undefined) result = Math.max(min, result);
  if (max !== undefined) result = Math.min(max, result);
  return result;
}

/**
 * Deterministic text measurement used by the layout engine. Arabic/Hebrew and
 * CJK glyphs are wider than Latin on average, so the estimate is script-aware.
 * The renderer's canvas measurement remains authoritative for painting; this
 * approximation only decides whether shrink-to-fit can satisfy a text box.
 */
export function estimateTextBlockHeight(layer: TextLayer, fontSize: number, width: number): number {
  const usable = Math.max(1, width - layer.padding * 2);
  const maxChars = Math.max(1, Math.floor(usable / estimateCharacterWidth(layer.text, fontSize)));
  let lines = 0;
  for (const paragraph of layer.text.split(/\r?\n/)) {
    if (paragraph.trim() === '') {
      lines += 1;
      continue;
    }
    lines += Math.max(1, Math.ceil(paragraph.length / maxChars));
  }
  return lines * fontSize * layer.lineHeight + layer.padding * 2;
}

function estimateCharacterWidth(text: string, fontSize: number): number {
  if (/[\u2E80-\u9FFF\uF900-\uFAFF\uAC00-\uD7AF]/.test(text)) return fontSize;
  if (
    /[\u0590-\u05FF\u0600-\u06FF\u0700-\u074F\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(
      text,
    )
  ) {
    return fontSize * 0.55;
  }
  return Math.max(1, fontSize * 0.52);
}

function resolveText(
  layer: TextLayer,
  source: LayoutSize,
  target: LayoutSize,
  warnings: LayoutWarning[],
): TextLayer {
  const next = structuredClone(layer);
  const layout = layer.layout ?? {};
  const horizontal = layout.horizontal ?? DEFAULT_HORIZONTAL;
  const vertical = layout.vertical ?? DEFAULT_VERTICAL;
  const dx = target.width - source.width;
  const dy = target.height - source.height;

  let width = layer.width;
  if (layout.width === 'relative') width = layer.width * (target.width / source.width);
  else if (horizontal === 'stretch') width += dx;
  next.width = Math.max(1, clamp(width, layout.minWidth, layout.maxWidth));

  if (horizontal === 'right') next.transform.x += dx;
  else if (horizontal === 'center') next.transform.x += dx / 2;

  if (layer.height !== undefined) {
    let height = layer.height;
    if (layout.height === 'relative') height = layer.height * (target.height / source.height);
    else if (vertical === 'stretch') height += dy;
    next.height = Math.max(1, clamp(height, layout.minHeight, layout.maxHeight));
  }
  if (vertical === 'bottom') next.transform.y += dy;
  else if (vertical === 'center') next.transform.y += dy / 2;

  if (next.autoFit === 'shrink' && next.height !== undefined) {
    const minFontSize = next.minFontSize ?? Math.max(8, next.fontSize * 0.4);
    let fontSize = next.fontSize;
    while (
      fontSize > minFontSize &&
      estimateTextBlockHeight(next, fontSize, next.width) > next.height
    ) {
      fontSize = Math.max(minFontSize, fontSize - 1);
    }
    next.fontSize = fontSize;
    if (estimateTextBlockHeight(next, fontSize, next.width) > next.height) {
      warnings.push({
        code: 'TEXT_DOES_NOT_FIT',
        layerId: layer.id,
        message: `Text layer "${layer.name}" cannot fit its box even at ${Math.round(fontSize)}px.`,
      });
    }
  }

  return next;
}

/**
 * Resolves one layer from a source artboard size to a target device size using
 * its optional constraints. Anchors keep the intended edge relationship;
 * "stretch" grows the box instead of scaling the artwork (so captures and text
 * reflow rather than becoming distorted).
 */
export function resolveResponsiveLayer(
  layer: Layer,
  source: LayoutSize,
  target: LayoutSize,
  warnings: LayoutWarning[] = [],
): Layer {
  if (layer.type === 'group') {
    const next = structuredClone(layer) as GroupLayer;
    const layout = layer.layout ?? {};
    const horizontal = layout.horizontal ?? DEFAULT_HORIZONTAL;
    const vertical = layout.vertical ?? DEFAULT_VERTICAL;
    const dx = target.width - source.width;
    const dy = target.height - source.height;

    let width = layer.width;
    if (layout.width === 'relative') width = layer.width * (target.width / source.width);
    else if (horizontal === 'stretch') width += dx;
    next.width = Math.max(1, clamp(width, layout.minWidth, layout.maxWidth));

    let height = layer.height;
    if (layout.height === 'relative') height = layer.height * (target.height / source.height);
    else if (vertical === 'stretch') height += dy;
    next.height = Math.max(1, clamp(height, layout.minHeight, layout.maxHeight));

    if (horizontal === 'right') next.transform.x += dx;
    else if (horizontal === 'center') next.transform.x += dx / 2;
    if (vertical === 'bottom') next.transform.y += dy;
    else if (vertical === 'center') next.transform.y += dy / 2;

    const childSource = { width: layer.width, height: layer.height };
    const childTarget = { width: next.width, height: next.height };
    next.children = layer.children.map((child) =>
      resolveResponsiveLayer(child, childSource, childTarget, warnings),
    );
    return next;
  }

  if (layer.type === 'text') return resolveText(layer, source, target, warnings);

  const next = structuredClone(layer) as Exclude<Layer, GroupLayer | TextLayer>;
  const layout = layer.layout ?? {};
  const horizontal = layout.horizontal ?? DEFAULT_HORIZONTAL;
  const vertical = layout.vertical ?? DEFAULT_VERTICAL;
  const dx = target.width - source.width;
  const dy = target.height - source.height;

  let width = layer.width;
  if (layout.width === 'relative') width = layer.width * (target.width / source.width);
  else if (horizontal === 'stretch') width += dx;
  next.width = Math.max(1, clamp(width, layout.minWidth, layout.maxWidth));

  if (next.type !== 'device') {
    let height = next.height;
    if (layout.height === 'relative') height = next.height * (target.height / source.height);
    else if (vertical === 'stretch') height += dy;
    next.height = Math.max(1, clamp(height, layout.minHeight, layout.maxHeight));
  }

  if (horizontal === 'right') next.transform.x += dx;
  else if (horizontal === 'center') next.transform.x += dx / 2;
  if (vertical === 'bottom') next.transform.y += dy;
  else if (vertical === 'center') next.transform.y += dy / 2;

  return next;
}

/** Resolves every layer of an artboard to a new target size. */
export function resolveArtboardLayout(artboard: Artboard, target: LayoutSize): LayoutResolution {
  const warnings: LayoutWarning[] = [];
  const source = { width: artboard.width, height: artboard.height };
  const next: Artboard = {
    ...structuredClone(artboard),
    width: Math.round(target.width),
    height: Math.round(target.height),
    layers: artboard.layers.map((layer) => resolveResponsiveLayer(layer, source, target, warnings)),
  };
  return { artboard: next, warnings };
}

/** Applies a variant patch to a layer, merging nested transform values. */
export function applyLayerPatch(layer: Layer, patch: Record<string, unknown>): Layer {
  const next = structuredClone(layer) as Layer & Record<string, unknown>;
  for (const [key, value] of Object.entries(patch)) {
    if (key === 'transform' && value && typeof value === 'object') {
      next.transform = { ...next.transform, ...(value as Record<string, unknown>) } as never;
      continue;
    }
    if (value === undefined) continue;
    (next as Record<string, unknown>)[key] = structuredClone(value);
  }
  return next as Layer;
}
function patchLayers(
  layers: readonly Layer[],
  patches: ReadonlyMap<string, Record<string, unknown>>,
): Layer[] {
  return layers.map((layer) => {
    const patched = patches.has(layer.id)
      ? applyLayerPatch(layer, patches.get(layer.id)!)
      : structuredClone(layer);
    if (patched.type === 'group') {
      patched.children = patchLayers(patched.children, patches);
    }
    return patched;
  });
}

export type ResolveVariantInput = {
  target: LayoutSize;
  /** Restrict layout resolution to one artboard; defaults to every artboard. */
  artboardId?: string;
  /** Persisted preset id to stamp onto resolved artboards. */
  presetId?: string;
};

/**
 * Produces the resolved document for one device variant:
 * 1. every artboard is adapted with the responsive layout engine;
 * 2. explicit per-layer variant patches are applied last, so they always win
 *    over inherited values;
 * 3. removing a patch (reset) restores the inherited result automatically.
 */
export function resolveVariantDocument(
  document: DesignDocument,
  variant: DesignDocument['variants'][number],
  input: ResolveVariantInput,
): { document: DesignDocument; warnings: LayoutWarning[] } {
  const warnings: LayoutWarning[] = [];
  const patches = new Map(
    variant.layerPatches.map((entry) => [entry.layerId, entry.patch] as const),
  );

  const artboards = document.artboards.map((artboard) => {
    if (input.artboardId && artboard.id !== input.artboardId) return structuredClone(artboard);
    const resolution = resolveArtboardLayout(artboard, input.target);
    warnings.push(...resolution.warnings);
    const resolved = resolution.artboard;
    resolved.layers = patchLayers(resolved.layers, patches);
    if (input.presetId) resolved.devicePresetId = input.presetId;
    return resolved;
  });

  const sharedLayers = patchLayers(
    document.sharedLayers.map((layer) =>
      resolveResponsiveLayer(
        layer,
        {
          width: document.artboards[0]?.width ?? input.target.width,
          height: document.artboards[0]?.height ?? input.target.height,
        },
        input.target,
        warnings,
      ),
    ),
    patches,
  );

  return {
    document: { ...structuredClone(document), artboards, sharedLayers },
    warnings,
  };
}
