import {
  walkLayers,
  type Artboard,
  type DesignDocument,
  type Layer,
} from '@appora/design-document';
import { resolveLocalizedDocument } from '@appora/localization-core';
import { stableHash } from './canonical';

export type DependencyAsset = {
  id: string;
  sha256: string;
};

export type DependencyFont = {
  id: string;
  family: string;
  weight: number;
  style: string;
  /** Stable digest of the font bytes when known. */
  hash?: string;
};

export type OutputDependencyInput = {
  document: DesignDocument;
  artboardId: string;
  locale: string;
  targetId: string;
  specificationVersion: string;
  format: string;
  quality: number;
  width: number;
  height: number;
  rendererVersion: string;
  assets: readonly DependencyAsset[];
  fonts: readonly DependencyFont[];
};

function layerRefs(layers: readonly Layer[], assetIds: Set<string>, fonts: Set<string>) {
  walkLayers(layers, (layer) => {
    if (layer.type === 'device') assetIds.add(layer.captureAssetId);
    if (layer.type === 'image') assetIds.add(layer.assetId);
    if (layer.type === 'text') fonts.add(`${layer.fontFamily}:${layer.fontWeight}`);
  });
}

function relevantSlots(document: DesignDocument, artboard: Artboard) {
  return document.captureSlots.filter(
    (slot) => !slot.artboardId || slot.artboardId === artboard.id,
  );
}

/**
 * Hash of every input that can change a single rendered output. Rendering the
 * same plan item with the same hash can safely reuse a previous file; any
 * document, asset, font, renderer or specification change invalidates it.
 */
export function computeOutputDependencyHash(input: OutputDependencyInput): string {
  const localized = resolveLocalizedDocument(input.document, input.locale).document;
  const index = localized.artboards.findIndex((artboard) => artboard.id === input.artboardId);
  if (index === -1) throw new Error(`Artboard ${input.artboardId} is missing from the document.`);
  const artboard = localized.artboards[index]!;

  const assetIds = new Set<string>();
  const fontKeys = new Set<string>();
  layerRefs(artboard.layers, assetIds, fontKeys);
  layerRefs(localized.sharedLayers, assetIds, fontKeys);
  const slots = relevantSlots(localized, artboard);
  for (const slot of slots) {
    for (const assetId of slot.assetIds) assetIds.add(assetId);
  }

  const assetHashes = [...assetIds].sort().map((id) => ({
    id,
    sha256: input.assets.find((asset) => asset.id === id)?.sha256 ?? 'missing',
  }));
  const fontHashes = [...fontKeys].sort().map((key) => {
    const [family, weight] = key.split(':');
    const match = input.fonts.find(
      (font) => font.family === family && String(font.weight) === weight,
    );
    return {
      key,
      hash: match?.hash ?? match?.id ?? 'missing',
    };
  });

  const locale = localized.localization.locales.find((entry) => entry.id === input.locale);
  const strings = localized.strings.filter((entry) => entry.locale === input.locale);
  const variants = localized.variants.filter(
    (variant) =>
      (!variant.artboardId || variant.artboardId === artboard.id) &&
      (!variant.locale || variant.locale === input.locale),
  );

  return stableHash({
    version: 1,
    rendererVersion: input.rendererVersion,
    targetId: input.targetId,
    specificationVersion: input.specificationVersion,
    output: {
      format: input.format,
      quality: input.quality,
      width: input.width,
      height: input.height,
    },
    locale,
    strings,
    tokens: localized.tokens,
    sharedLayers: localized.sharedLayers,
    artboard,
    slots,
    variants,
    assets: assetHashes,
    fonts: fontHashes,
  });
}

export type ArtboardDependency = {
  artboardId: string;
  hash: string;
};

/** Hash all artboards in a document, used by release comparison screens. */
export function computeArtboardDependencyHashes(input: {
  document: DesignDocument;
  locale: string;
  assets: readonly DependencyAsset[];
  fonts: readonly DependencyFont[];
  rendererVersion?: string;
}): ArtboardDependency[] {
  return input.document.artboards.map((artboard) => ({
    artboardId: artboard.id,
    hash: computeOutputDependencyHash({
      document: input.document,
      artboardId: artboard.id,
      locale: input.locale,
      targetId: 'dependency-preview',
      specificationVersion: 'preview',
      format: 'png',
      quality: 90,
      width: artboard.width,
      height: artboard.height,
      rendererVersion: input.rendererVersion ?? 'preview',
      assets: input.assets,
      fonts: input.fonts,
    }),
  }));
}
