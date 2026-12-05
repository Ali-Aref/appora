import { applyLayerPatch, estimateTextBlockHeight, type LayoutWarning } from '@appora/editor-core';
import {
  localizedStringKey,
  type Artboard,
  type CaptureSlot,
  type DesignDocument,
  type Layer,
  type LocaleDefinition,
  type TextLayer,
} from '@appora/design-document';
import {
  buildStringCatalog,
  findLocale,
  findTranslation,
  sourceLocaleOf,
  textDirectionForLocale,
} from './catalog';

export type LocalizationWarningCode =
  | 'LOCALE_UNKNOWN'
  | 'TRANSLATION_MISSING'
  | 'TRANSLATION_STALE'
  | 'TRANSLATION_FALLBACK'
  | 'TRANSLATION_OVERFLOW'
  | 'CAPTURE_LOCALE_FALLBACK'
  | 'CAPTURE_LOCALE_MISSING'
  | 'RTL_LAYOUT_MIRRORED';

export type LocalizationWarning = {
  code: LocalizationWarningCode;
  severity: 'blocker' | 'warning' | 'note';
  locale: string;
  message: string;
  artboardId?: string;
  layerId?: string;
  stringKey?: string;
  slotId?: string;
};

export type ResolvedLocalizedDocument = {
  document: DesignDocument;
  locale: string;
  direction: 'ltr' | 'rtl';
  mirrorLayout: boolean;
  warnings: LocalizationWarning[];
};

export type ResolveLocalizedDocumentOptions = {
  /**
   * Override the locale definition's mirror setting. Tests and the editor use
   * this to preview the effect before persisting it.
   */
  mirrorLayout?: boolean;
  /** Skip text translation (used by layout-only previews). */
  translate?: boolean;
  /** Skip localized capture replacement. */
  captures?: boolean;
};

function walkLayers(
  layers: readonly Layer[],
  visit: (layer: Layer, parent?: Layer) => void,
  parent?: Layer,
): void {
  for (const layer of layers) {
    visit(layer, parent);
    if (layer.type === 'group') walkLayers(layer.children, visit, layer);
  }
}

function mirrorLayer(layer: Layer, width: number): Layer {
  const clone = structuredClone(layer) as Layer;
  if (clone.type === 'device') return clone;
  if (clone.type === 'image' && clone.mirror !== true) return clone;

  if (clone.mirror === false) {
    if (clone.type === 'group') {
      clone.children =
        layer.type === 'group' ? layer.children.map((child) => structuredClone(child)) : [];
    }
    return clone;
  }

  clone.transform.x = width - clone.transform.x - clone.width;

  if (clone.type === 'text') {
    if (clone.align === 'left') clone.align = 'right';
    else if (clone.align === 'right') clone.align = 'left';
  }

  if (clone.type === 'group' && layer.type === 'group') {
    clone.children = layer.children.map((child) => mirrorLayer(child, layer.width));
  }
  return clone;
}

function mirrorDocumentLayout(document: DesignDocument): void {
  const sharedWidth = document.artboards[0]?.width ?? 0;
  document.sharedLayers = document.sharedLayers.map((layer) => mirrorLayer(layer, sharedWidth));
  document.artboards = document.artboards.map((artboard) => ({
    ...artboard,
    layers: artboard.layers.map((layer) => mirrorLayer(layer, artboard.width)),
  }));
}

/**
 * Preferred localized capture slot for a specific layer. A layer binding always
 * wins over an artboard-wide binding; cross-locale slots are never considered.
 */
export function localizedCaptureSlot(
  document: DesignDocument,
  artboard: Artboard,
  layer: Layer,
  localeId: string,
): CaptureSlot | undefined {
  const candidates = document.captureSlots.filter((slot) => slot.locale === localeId);
  const exact = candidates.find(
    (slot) => slot.layerId === layer.id && (!slot.artboardId || slot.artboardId === artboard.id),
  );
  if (exact) return exact;
  const artboardWide = candidates.find(
    (slot) => slot.artboardId === artboard.id && slot.layerId === undefined,
  );
  if (artboardWide) return artboardWide;
  if (layer.type === 'device') {
    return candidates.find(
      (slot) => slot.deviceId === layer.deviceId && slot.artboardId === undefined,
    );
  }
  return undefined;
}

export function requiredLocalizedSlots(document: DesignDocument, localeId: string): CaptureSlot[] {
  return document.captureSlots.filter((slot) => slot.locale === localeId && slot.required === true);
}

function applyTranslations(
  document: DesignDocument,
  locale: LocaleDefinition,
  localeId: string,
  warnings: LocalizationWarning[],
): void {
  const sourceLocale = sourceLocaleOf(document);
  const direction = locale.direction ?? textDirectionForLocale(localeId);
  const catalog = buildStringCatalog(document);
  const sourceByKey = new Map(catalog.entries.map((entry) => [entry.key, entry.sourceText]));

  const visit = (layer: Layer, artboardId?: string) => {
    if (layer.type !== 'text' || !layer.stringId) {
      if (layer.type === 'group') {
        layer.children.forEach((child) => visit(child, artboardId));
      }
      return;
    }
    const key = layer.stringId;
    const translation = findTranslation(document, key, localeId);
    if (localeId === sourceLocale) {
      if (layer.direction === 'auto') layer.direction = direction;
      return;
    }
    if (!translation) {
      warnings.push({
        code:
          document.localization.fallback === 'source'
            ? 'TRANSLATION_FALLBACK'
            : 'TRANSLATION_MISSING',
        severity: 'warning',
        locale: localeId,
        stringKey: key,
        layerId: layer.id,
        artboardId,
        message: `"${layer.name}" has no ${localeId} translation; the ${sourceLocale} source text is used.`,
      });
      if (layer.direction === 'auto') layer.direction = direction;
      return;
    }
    layer.text = translation.value;
    if (layer.direction === 'auto') layer.direction = translation.direction ?? direction;
    if (translation.status === 'stale') {
      warnings.push({
        code: 'TRANSLATION_STALE',
        severity: 'warning',
        locale: localeId,
        stringKey: key,
        layerId: layer.id,
        artboardId,
        message: `The ${localeId} translation for "${layer.name}" is stale because the source text changed.`,
      });
    }
    if (translation.status === 'draft') {
      warnings.push({
        code: 'TRANSLATION_MISSING',
        severity: 'note',
        locale: localeId,
        stringKey: key,
        layerId: layer.id,
        artboardId,
        message: `The ${localeId} translation for "${layer.name}" is still a draft and has not been reviewed.`,
      });
    }
    void sourceByKey.get(key);
  };

  walkLayers(document.sharedLayers, (layer) => visit(layer));
  for (const artboard of document.artboards) {
    walkLayers(artboard.layers, (layer) => visit(layer, artboard.id));
  }
}

function applyLocalizedCaptures(
  document: DesignDocument,
  localeId: string,
  warnings: LocalizationWarning[],
): void {
  const hasAnyLocaleSlot = document.captureSlots.some((slot) => slot.locale === localeId);
  for (const artboard of document.artboards) {
    walkLayers(artboard.layers, (layer) => {
      if (layer.type !== 'device' && layer.type !== 'image') return;
      const slot = localizedCaptureSlot(document, artboard, layer, localeId);
      if (!slot) {
        if (hasAnyLocaleSlot) {
          warnings.push({
            code: 'CAPTURE_LOCALE_FALLBACK',
            severity: 'note',
            locale: localeId,
            artboardId: artboard.id,
            layerId: layer.id,
            message: `"${artboard.name}" uses its base capture for ${localeId}; no localized capture is assigned.`,
          });
        }
        return;
      }
      const assetId = slot.assetIds[0];
      if (!assetId) {
        if (slot.required) {
          warnings.push({
            code: 'CAPTURE_LOCALE_MISSING',
            severity: 'blocker',
            locale: localeId,
            artboardId: artboard.id,
            layerId: layer.id,
            slotId: slot.id,
            message: `The required ${localeId} capture for "${artboard.name}" is not assigned.`,
          });
        }
        return;
      }
      if (layer.type === 'device') layer.captureAssetId = assetId;
      else layer.assetId = assetId;
    });
  }
}

function applyLocaleVariant(document: DesignDocument, localeId: string): void {
  const variant = document.variants.find((entry) => entry.locale === localeId);
  if (!variant || variant.layerPatches.length === 0) return;
  const patches = new Map(
    variant.layerPatches.map((entry) => [entry.layerId, entry.patch] as const),
  );
  const patchLayer = (layer: Layer): Layer => {
    const patched = patches.has(layer.id) ? applyLayerPatch(layer, patches.get(layer.id)!) : layer;
    if (patched.type === 'group') {
      patched.children = patched.children.map(patchLayer);
    }
    return patched;
  };
  document.sharedLayers = document.sharedLayers.map(patchLayer);
  document.artboards = document.artboards.map((artboard) => ({
    ...artboard,
    layers: artboard.layers.map(patchLayer),
  }));
}

function translationOverflowWarnings(
  document: DesignDocument,
  localeId: string,
): LocalizationWarning[] {
  const warnings: LocalizationWarning[] = [];
  const inspect = (layer: Layer, artboardId?: string) => {
    if (layer.type === 'text' && layer.height !== undefined) {
      const fit = (fontSize: number) =>
        estimateTextBlockHeight(layer, fontSize, layer.width) <= layer.height! + 0.5;
      if (!fit(layer.fontSize) && layer.autoFit !== 'shrink') {
        warnings.push({
          code: 'TRANSLATION_OVERFLOW',
          severity: 'warning',
          locale: localeId,
          layerId: layer.id,
          artboardId,
          stringKey: layer.stringId,
          message: `"${layer.name}" overflows its fixed box in ${localeId}. Enable shrink-to-fit or shorten the translation.`,
        });
      }
    }
    if (layer.type === 'group') layer.children.forEach((child) => inspect(child, artboardId));
  };
  walkLayers(document.sharedLayers, (layer) => inspect(layer));
  for (const artboard of document.artboards) {
    walkLayers(artboard.layers, (layer) => inspect(layer, artboard.id));
  }
  return warnings;
}

/**
 * Produces the document that should be rendered for one locale:
 * 1. RTL layout mirroring (captures are never flipped automatically);
 * 2. stable-ID translations with an explicit source fallback;
 * 3. localized capture replacement;
 * 4. explicit per-locale layer patches, which always win over inherited values.
 */
export function resolveLocalizedDocument(
  document: DesignDocument,
  localeId: string,
  options: ResolveLocalizedDocumentOptions = {},
): ResolvedLocalizedDocument {
  const output = structuredClone(document);
  const locale = findLocale(output, localeId);
  const warnings: LocalizationWarning[] = [];
  if (!locale) {
    warnings.push({
      code: 'LOCALE_UNKNOWN',
      severity: 'blocker',
      locale: localeId,
      message: `Locale ${localeId} is not configured for this document.`,
    });
  }
  const resolvedLocale = locale ?? {
    id: localeId,
    name: localeId,
    nativeName: localeId,
    direction: textDirectionForLocale(localeId),
    enabled: true,
    mirrorLayout: textDirectionForLocale(localeId) === 'rtl',
    storeLocales: {},
  };
  const mirrorLayout = options.mirrorLayout ?? resolvedLocale.mirrorLayout;

  if (mirrorLayout && (resolvedLocale.direction ?? textDirectionForLocale(localeId)) === 'rtl') {
    mirrorDocumentLayout(output);
    warnings.push({
      code: 'RTL_LAYOUT_MIRRORED',
      severity: 'note',
      locale: localeId,
      message: `Text and shape layout was mirrored for ${localeId}. Device captures and logos were kept in place.`,
    });
  }

  if (options.translate !== false) {
    applyTranslations(output, resolvedLocale, localeId, warnings);
  }
  if (options.captures !== false) {
    applyLocalizedCaptures(output, localeId, warnings);
  }
  applyLocaleVariant(output, localeId);
  warnings.push(...translationOverflowWarnings(output, localeId));

  return {
    document: output,
    locale: localeId,
    direction: resolvedLocale.direction ?? textDirectionForLocale(localeId),
    mirrorLayout,
    warnings,
  };
}

/** Text layers that would be silently shown in the source language. */
export function missingTranslationKeys(document: DesignDocument, localeId: string): string[] {
  if (localeId === sourceLocaleOf(document)) return [];
  return buildStringCatalog(document)
    .entries.filter((entry) => !entry.translations[localeId]?.value.trim())
    .map((entry) => entry.key);
}

export function staleTranslationKeys(document: DesignDocument, localeId: string): string[] {
  if (localeId === sourceLocaleOf(document)) return [];
  return buildStringCatalog(document)
    .entries.filter((entry) => entry.translations[localeId]?.status === 'stale')
    .map((entry) => entry.key);
}

export function markTranslationsStale(document: DesignDocument, stringKey: string): void {
  const sourceLocale = sourceLocaleOf(document);
  for (const row of document.strings) {
    if (localizedStringKey(row) === stringKey && row.locale !== sourceLocale) {
      row.status = 'stale';
    }
  }
}

export type { LayoutWarning };
export type { TextLayer };
