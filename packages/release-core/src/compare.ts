import {
  walkLayers,
  type Artboard,
  type DesignDocument,
  type Layer,
} from '@appora/design-document';
import { localizedStringKey } from '@appora/design-document';
import type { ChangeKind, RevisionComparison } from './types';
import { canonicalJson } from './canonical';

type LayerEntry = { layer: Layer; shared: boolean; artboardId?: string };

function collectLayers(document: DesignDocument): Map<string, LayerEntry[]> {
  const map = new Map<string, LayerEntry[]>();
  const add = (entry: LayerEntry) => {
    const entries = map.get(entry.layer.id) ?? [];
    entries.push(entry);
    map.set(entry.layer.id, entries);
  };
  walkLayers(document.sharedLayers, (layer) => add({ layer, shared: true }));
  for (const artboard of document.artboards) {
    walkLayers(artboard.layers, (layer) => add({ layer, shared: false, artboardId: artboard.id }));
  }
  return map;
}

/** Properties that define a capture binding rather than visual styling. */
function captureFingerprint(layer: Layer): string {
  if (layer.type === 'device') return canonicalJson({ captureAssetId: layer.captureAssetId });
  if (layer.type === 'image') return canonicalJson({ assetId: layer.assetId });
  return '';
}

function styleFingerprint(layer: Layer): string {
  if (layer.type === 'text') {
    const { text: _text, ...rest } = layer;
    return canonicalJson(rest);
  }
  if (layer.type === 'device') {
    const { captureAssetId: _capture, ...rest } = layer;
    return canonicalJson(rest);
  }
  if (layer.type === 'image') {
    const { assetId: _asset, ...rest } = layer;
    return canonicalJson(rest);
  }
  if (layer.type === 'group') {
    const { children: _children, ...rest } = layer;
    return canonicalJson(rest);
  }
  return canonicalJson(layer);
}

function textFingerprint(layer: Layer): string {
  return layer.type === 'text' ? layer.text : '';
}

export function compareDocuments(
  before: DesignDocument,
  after: DesignDocument,
): RevisionComparison {
  const captures = new Set<string>();
  const styles = new Set<string>();
  const translations = new Set<string>();
  const structure = new Set<string>();
  const affected = new Map<string, Set<ChangeKind>>();

  const allArtboardIds = new Set(after.artboards.map((artboard) => artboard.id));
  const beforeArtboards = new Map(before.artboards.map((artboard) => [artboard.id, artboard]));
  const afterArtboards = new Map(after.artboards.map((artboard) => [artboard.id, artboard]));

  const mark = (artboardIds: Iterable<string>, kind: ChangeKind) => {
    for (const artboardId of artboardIds) {
      if (!allArtboardIds.has(artboardId)) continue;
      const set = affected.get(artboardId) ?? new Set<ChangeKind>();
      set.add(kind);
      affected.set(artboardId, set);
    }
  };
  const markAll = (kind: ChangeKind) => mark(allArtboardIds, kind);

  // Artboard structure and properties.
  for (const id of new Set([...beforeArtboards.keys(), ...afterArtboards.keys()])) {
    const previous = beforeArtboards.get(id);
    const next = afterArtboards.get(id);
    if (!previous || !next) {
      structure.add(`artboard:${id}`);
      continue;
    }
    if (canonicalJson(previous) === canonicalJson(next)) continue;
    const structural =
      previous.name !== next.name ||
      previous.width !== next.width ||
      previous.height !== next.height ||
      previous.kind !== next.kind ||
      canonicalJson(previous.panorama) !== canonicalJson(next.panorama) ||
      canonicalJson(previous.guides) !== canonicalJson(next.guides);
    if (structural) {
      structure.add(`artboard:${id}`);
      mark([id], 'structure');
    }
    if (
      canonicalJson(previous.background) !== canonicalJson(next.background) ||
      previous.backgroundToken !== next.backgroundToken ||
      previous.devicePresetId !== next.devicePresetId
    ) {
      styles.add(`artboard:${id}:background`);
      mark([id], 'style');
    }
  }

  // Layer changes. Shared layers affect every artboard; artboard layers affect
  // only their own artboard.
  const beforeLayers = collectLayers(before);
  const afterLayers = collectLayers(after);
  const layerIds = new Set([...beforeLayers.keys(), ...afterLayers.keys()]);
  for (const layerId of layerIds) {
    const previousEntries = beforeLayers.get(layerId) ?? [];
    const nextEntries = afterLayers.get(layerId) ?? [];
    const previous =
      previousEntries.find((entry) => !entry.shared)?.layer ?? previousEntries[0]?.layer;
    const next = nextEntries.find((entry) => !entry.shared)?.layer ?? nextEntries[0]?.layer;
    const shared =
      previousEntries.some((entry) => entry.shared) || nextEntries.some((entry) => entry.shared);
    const targets = () => {
      if (shared) return allArtboardIds.values();
      const ids = new Set<string>();
      for (const entry of [...previousEntries, ...nextEntries]) {
        if (entry.artboardId) ids.add(entry.artboardId);
      }
      return ids.values();
    };

    if (!previous || !next) {
      structure.add(`layer:${layerId}`);
      mark(targets(), 'structure');
      continue;
    }
    if (captureFingerprint(previous) !== captureFingerprint(next)) {
      captures.add(`layer:${layerId}`);
      mark(targets(), 'capture');
    }
    if (textFingerprint(previous) !== textFingerprint(next)) {
      if (next.type === 'text' && next.stringId) translations.add(next.stringId);
      else styles.add(`layer:${layerId}:content`);
      mark(targets(), 'translation');
    }
    if (styleFingerprint(previous) !== styleFingerprint(next)) {
      styles.add(`layer:${layerId}`);
      mark(targets(), 'style');
    }
  }

  // Translation catalogs.
  const beforeStrings = new Map(
    before.strings.map((entry) => [`${entry.locale}:${localizedStringKey(entry)}`, entry]),
  );
  const afterStrings = new Map(
    after.strings.map((entry) => [`${entry.locale}:${localizedStringKey(entry)}`, entry]),
  );
  const affectedByString = new Map<string, Set<string>>();
  const indexStringLayers = (document: DesignDocument, target: Map<string, Set<string>>) => {
    for (const artboard of document.artboards) {
      walkLayers(artboard.layers, (layer) => {
        if (layer.type !== 'text' || !layer.stringId) return;
        const set = target.get(layer.stringId) ?? new Set<string>();
        set.add(artboard.id);
        target.set(layer.stringId, set);
      });
    }
    walkLayers(document.sharedLayers, (layer) => {
      if (layer.type !== 'text' || !layer.stringId) return;
      const set = target.get(layer.stringId) ?? new Set<string>();
      for (const artboard of document.artboards) set.add(artboard.id);
      target.set(layer.stringId, set);
    });
  };
  indexStringLayers(after, affectedByString);
  for (const key of new Set([...beforeStrings.keys(), ...afterStrings.keys()])) {
    if (canonicalJson(beforeStrings.get(key)) === canonicalJson(afterStrings.get(key))) continue;
    translations.add(key);
    const stringKey = key.slice(key.indexOf(':') + 1);
    mark(affectedByString.get(stringKey) ?? allArtboardIds, 'translation');
  }
  if (canonicalJson(before.localization.locales) !== canonicalJson(after.localization.locales)) {
    structure.add('localization:locales');
    markAll('structure');
  }
  if (canonicalJson(before.localization.glossary) !== canonicalJson(after.localization.glossary)) {
    structure.add('localization:glossary');
  }

  // Capture slots and semantic bindings.
  const beforeSlots = new Map(before.captureSlots.map((slot) => [slot.id, slot]));
  const afterSlots = new Map(after.captureSlots.map((slot) => [slot.id, slot]));
  for (const slotId of new Set([...beforeSlots.keys(), ...afterSlots.keys()])) {
    const previous = beforeSlots.get(slotId);
    const next = afterSlots.get(slotId);
    if (!previous || !next) {
      structure.add(`slot:${slotId}`);
      const artboardId = next?.artboardId ?? previous?.artboardId;
      mark(artboardId ? [artboardId] : allArtboardIds, 'structure');
      continue;
    }
    if (canonicalJson(previous.assetIds) !== canonicalJson(next.assetIds)) {
      captures.add(`slot:${slotId}`);
      mark(next.artboardId ? [next.artboardId] : allArtboardIds, 'capture');
    }
    if (
      previous.name !== next.name ||
      previous.platform !== next.platform ||
      previous.family !== next.family ||
      previous.locale !== next.locale ||
      previous.semanticKey !== next.semanticKey ||
      previous.required !== next.required
    ) {
      structure.add(`slot:${slotId}:binding`);
      mark(next.artboardId ? [next.artboardId] : allArtboardIds, 'structure');
    }
  }

  if (canonicalJson(before.tokens) !== canonicalJson(after.tokens)) {
    styles.add('tokens');
    markAll('style');
  }
  if (canonicalJson(before.variants) !== canonicalJson(after.variants)) {
    styles.add('variants');
    for (const variant of [...before.variants, ...after.variants]) {
      const id = variant.artboardId;
      mark(id ? [id] : allArtboardIds, 'style');
    }
  }
  if (canonicalJson(before.sharedLayers) !== canonicalJson(after.sharedLayers)) {
    // Layer-level changes above carry the detail; this guards raw reorders.
    structure.add('sharedLayers');
    markAll('structure');
  }

  const affectedArtboards = after.artboards
    .map((artboard: Artboard) => ({
      id: artboard.id,
      name: artboard.name,
      changes: [...(affected.get(artboard.id) ?? [])].sort(),
    }))
    .filter((artboard) => artboard.changes.length > 0);

  return {
    changed: captures.size + styles.size + translations.size + structure.size > 0,
    captures: [...captures].sort(),
    styles: [...styles].sort(),
    translations: [...translations].sort(),
    structure: [...structure].sort(),
    affectedArtboards,
    summary: {
      captures: captures.size,
      styles: styles.size,
      translations: translations.size,
      structure: structure.size,
      affectedArtboards: affectedArtboards.length,
    },
  };
}
