import { createId, type DesignDocument, type VariantOverride } from '@appora/design-document';

export type VariantInput = {
  id?: string;
  name: string;
  presetId?: string;
  orientation?: 'portrait' | 'landscape';
  targetWidth?: number;
  targetHeight?: number;
  artboardId?: string;
  locale?: string;
};

export function createDeviceVariant(input: VariantInput): VariantOverride {
  const variant: VariantOverride = {
    id: input.id ?? createId('variant'),
    name: input.name.slice(0, 120),
    layerPatches: [],
  };
  if (input.presetId) variant.presetId = input.presetId;
  if (input.orientation) variant.orientation = input.orientation;
  if (input.targetWidth) variant.targetWidth = Math.round(input.targetWidth);
  if (input.targetHeight) variant.targetHeight = Math.round(input.targetHeight);
  if (input.artboardId) variant.artboardId = input.artboardId;
  if (input.locale) variant.locale = input.locale;
  return variant;
}

export function findVariant(
  document: DesignDocument,
  variantId: string,
): VariantOverride | undefined {
  return document.variants.find((variant) => variant.id === variantId);
}

export function variantPatch(
  variant: VariantOverride,
  layerId: string,
): Record<string, unknown> | undefined {
  return variant.layerPatches.find((entry) => entry.layerId === layerId)?.patch;
}

export function isVariantPropertyOverridden(
  variant: VariantOverride,
  layerId: string,
  property: string,
): boolean {
  const patch = variantPatch(variant, layerId);
  return patch !== undefined && property in patch;
}

export function overriddenLayerIds(variant: VariantOverride): string[] {
  return variant.layerPatches
    .filter((entry) => Object.keys(entry.patch).length > 0)
    .map((entry) => entry.layerId);
}

export function variantOverrideCount(variant: VariantOverride): number {
  return variant.layerPatches.reduce((total, entry) => total + Object.keys(entry.patch).length, 0);
}

/** Returns a new variant with the patch merged into the layer's existing patch. */
export function withVariantPatch(
  variant: VariantOverride,
  layerId: string,
  patch: Record<string, unknown>,
): VariantOverride {
  const next: VariantOverride = {
    ...structuredClone(variant),
    layerPatches: structuredClone(variant.layerPatches),
  };
  const existing = next.layerPatches.find((entry) => entry.layerId === layerId);
  if (existing) {
    existing.patch = { ...existing.patch, ...structuredClone(patch) };
  } else {
    next.layerPatches.push({ layerId, patch: structuredClone(patch) });
  }
  return next;
}

/**
 * Removes explicit overrides for a layer. With `properties` only those keys are
 * removed; otherwise the whole layer patch is dropped. Inherited values from
 * the master design (and the responsive layout) become visible again.
 */
export function withoutVariantPatch(
  variant: VariantOverride,
  layerId: string,
  properties?: readonly string[],
): VariantOverride {
  const next: VariantOverride = {
    ...structuredClone(variant),
    layerPatches: structuredClone(variant.layerPatches),
  };
  const index = next.layerPatches.findIndex((entry) => entry.layerId === layerId);
  if (index === -1) return next;
  if (!properties || properties.length === 0) {
    next.layerPatches.splice(index, 1);
    return next;
  }
  const entry = next.layerPatches[index]!;
  for (const property of properties) delete entry.patch[property];
  if (Object.keys(entry.patch).length === 0) next.layerPatches.splice(index, 1);
  return next;
}

export type VariantTarget = { width: number; height: number };

/**
 * Target artboard size for a variant. Explicit target dimensions win; preset
 * capture dimensions are passed in by the caller so editor-core stays free of
 * device-library coupling.
 */
export function variantTargetSize(
  variant: VariantOverride,
  presetSize: VariantTarget | undefined,
  fallback: VariantTarget,
): VariantTarget {
  if (variant.targetWidth && variant.targetHeight) {
    return { width: variant.targetWidth, height: variant.targetHeight };
  }
  if (presetSize) {
    return variant.orientation === 'landscape'
      ? { width: presetSize.height, height: presetSize.width }
      : presetSize;
  }
  return fallback;
}
