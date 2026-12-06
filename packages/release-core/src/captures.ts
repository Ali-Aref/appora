import {
  walkLayers,
  type Artboard,
  type CaptureSlot,
  type DesignDocument,
  type DeviceLayer,
  type ImageLayer,
  type Layer,
} from '@appora/design-document';
import type {
  CaptureBindingImpact,
  SemanticCapturePreview,
  SemanticCaptureQuery,
  SemanticCaptureReplacement,
} from './types';

function scopeOf(query: SemanticCaptureQuery): 'all' | 'artboard' | 'slot' {
  return query.scope ?? 'all';
}

function findLayerInArtboard(artboard: Artboard, layerId: string): Layer | undefined {
  let found: Layer | undefined;
  walkLayers(artboard.layers, (layer) => {
    if (layer.id === layerId) found = layer;
  });
  return found;
}

function deviceLayersInArtboard(artboard: Artboard): DeviceLayer[] {
  const devices: DeviceLayer[] = [];
  walkLayers(artboard.layers, (layer) => {
    if (layer.type === 'device') devices.push(layer);
  });
  return devices;
}

function imageLayersInArtboard(artboard: Artboard): ImageLayer[] {
  const images: ImageLayer[] = [];
  walkLayers(artboard.layers, (layer) => {
    if (layer.type === 'image') images.push(layer);
  });
  return images;
}

function presetFamily(presetId: string | undefined): 'phone' | 'tablet' | undefined {
  if (!presetId) return undefined;
  if (presetId.includes('ipad') || presetId.includes('tablet')) return 'tablet';
  if (presetId.includes('iphone') || presetId.includes('phone') || presetId.includes('android')) {
    return 'phone';
  }
  return undefined;
}

function slotMatches(slot: CaptureSlot, query: SemanticCaptureQuery): boolean {
  if (query.slotId && slot.id !== query.slotId) return false;
  if (query.semanticKey && slot.semanticKey !== query.semanticKey) return false;
  if (query.platform && slot.platform !== query.platform) return false;
  if (query.family && query.family !== 'any' && (slot.family ?? 'any') !== query.family) {
    return false;
  }
  if (query.locale && slot.locale !== query.locale) return false;
  return true;
}

function artboardsForSlot(document: DesignDocument, slot: CaptureSlot): Artboard[] {
  if (slot.artboardId) {
    return document.artboards.filter((artboard) => artboard.id === slot.artboardId);
  }
  return document.artboards;
}

function layersForSlot(artboard: Artboard, slot: CaptureSlot): string[] {
  if (slot.layerId) {
    const layer = findLayerInArtboard(artboard, slot.layerId);
    return layer ? [layer.id] : [];
  }
  const family = slot.family && slot.family !== 'any' ? slot.family : undefined;
  return deviceLayersInArtboard(artboard)
    .filter((layer) => {
      if (!family) return true;
      const layerFamily = presetFamily(layer.presetId);
      return !layerFamily || layerFamily === family;
    })
    .map((layer) => layer.id);
}

export function previewSemanticCaptureReplacement(
  document: DesignDocument,
  query: SemanticCaptureQuery,
): SemanticCapturePreview {
  const scope = scopeOf(query);
  const artboardFilter = query.artboardIds ? new Set(query.artboardIds) : null;
  const bindings: CaptureBindingImpact[] = [];

  for (const slot of document.captureSlots) {
    if (!slotMatches(slot, query)) continue;
    for (const artboard of artboardsForSlot(document, slot)) {
      if (artboardFilter && !artboardFilter.has(artboard.id)) continue;
      const layerIds = layersForSlot(artboard, slot);
      if (scope === 'artboard' && !artboardFilter) continue;
      if (scope === 'slot' && !query.slotId && !query.semanticKey) continue;
      bindings.push({
        slotId: slot.id,
        slotName: slot.name,
        artboardId: artboard.id,
        artboardName: artboard.name,
        semanticKey: slot.semanticKey,
        locale: slot.locale,
        platform: slot.platform,
        family: slot.family,
        layerIds,
        currentAssetIds: [...slot.assetIds],
      });
    }
  }

  const semanticKeys = new Map<string, { slots: number; artboards: Set<string> }>();
  for (const slot of document.captureSlots) {
    if (!slot.semanticKey) continue;
    const entry = semanticKeys.get(slot.semanticKey) ?? { slots: 0, artboards: new Set<string>() };
    entry.slots += 1;
    for (const artboard of artboardsForSlot(document, slot)) entry.artboards.add(artboard.id);
    semanticKeys.set(slot.semanticKey, entry);
  }

  return {
    query: { ...query, scope },
    bindings,
    affectedArtboardIds: [...new Set(bindings.map((binding) => binding.artboardId))],
    affectedLayerIds: [...new Set(bindings.flatMap((binding) => binding.layerIds))],
    affectedSlotIds: [...new Set(bindings.map((binding) => binding.slotId))],
    availableSemanticKeys: [...semanticKeys.entries()]
      .map(([key, entry]) => ({
        key,
        slots: entry.slots,
        artboards: entry.artboards.size,
      }))
      .sort((a, b) => a.key.localeCompare(b.key)),
  };
}

/**
 * Replaces a semantic capture across every matching slot and the layers those
 * slots drive. The returned document is a deep clone, so release 1.0 revisions
 * are never mutated in place.
 */
export function replaceSemanticCapture(
  document: DesignDocument,
  query: SemanticCaptureQuery & { assetId: string },
): SemanticCaptureReplacement {
  const impact = previewSemanticCaptureReplacement(document, query);
  const next = structuredClone(document);
  const slotIds = new Set(impact.affectedSlotIds);
  for (const slot of next.captureSlots) {
    if (slotIds.has(slot.id)) slot.assetIds = [query.assetId];
  }

  const layerIds = new Set(impact.affectedLayerIds);
  let replacedLayers = 0;
  const replaceIn = (layers: DesignDocument['sharedLayers']) => {
    for (const layer of layers) {
      if (layerIds.has(layer.id)) {
        if (layer.type === 'device') {
          layer.captureAssetId = query.assetId;
          replacedLayers += 1;
        } else if (layer.type === 'image') {
          layer.assetId = query.assetId;
          replacedLayers += 1;
        }
      }
      if (layer.type === 'group') replaceIn(layer.children);
    }
  };
  replaceIn(next.sharedLayers);
  for (const artboard of next.artboards) replaceIn(artboard.layers);

  return {
    document: next,
    impact,
    replacedSlots: impact.affectedSlotIds.length,
    replacedLayers,
  };
}

/** Convenience list for the impact preview UI. */
export function semanticCaptureOptions(document: DesignDocument) {
  return previewSemanticCaptureReplacement(document, {}).availableSemanticKeys;
}

/**
 * Slots without a semantic key are still addressable by name/id; this helper
 * lists them so a project created before Sprint 09 can be migrated in place.
 */
export function unkeyedCaptureSlots(document: DesignDocument): CaptureSlot[] {
  return document.captureSlots.filter((slot) => !slot.semanticKey);
}

export function assignSemanticKey(
  document: DesignDocument,
  slotId: string,
  semanticKey: string,
): DesignDocument {
  const next = structuredClone(document);
  const slot = next.captureSlots.find((entry) => entry.id === slotId);
  if (slot) slot.semanticKey = semanticKey;
  return next;
}

export function captureSlotsForArtboardIds(
  document: DesignDocument,
  artboardIds: readonly string[],
): CaptureSlot[] {
  const ids = new Set(artboardIds);
  return document.captureSlots.filter((slot) => !slot.artboardId || ids.has(slot.artboardId));
}

export function imageLayersToReplace(document: DesignDocument): ImageLayer[] {
  const layers: ImageLayer[] = [];
  for (const artboard of document.artboards) layers.push(...imageLayersInArtboard(artboard));
  return layers;
}

/** Rewrites every asset reference in a document using an old -> new id map. */
export function remapAssetIds(
  document: DesignDocument,
  mapping: ReadonlyMap<string, string>,
): DesignDocument {
  const next = structuredClone(document);
  const rewrite = (layers: DesignDocument['sharedLayers']) => {
    for (const layer of layers) {
      if (layer.type === 'device' && mapping.has(layer.captureAssetId)) {
        layer.captureAssetId = mapping.get(layer.captureAssetId)!;
      }
      if (layer.type === 'image' && mapping.has(layer.assetId)) {
        layer.assetId = mapping.get(layer.assetId)!;
      }
      if (layer.type === 'group') rewrite(layer.children);
    }
  };
  rewrite(next.sharedLayers);
  for (const artboard of next.artboards) rewrite(artboard.layers);
  for (const slot of next.captureSlots) {
    slot.assetIds = slot.assetIds.map((id) => mapping.get(id) ?? id);
  }
  return next;
}
