import { produce, current, type Draft } from 'immer';
import {
  applyBrandTokens,
  artboardPanoramaOffset,
  createId,
  localizedStringKey,
  type Artboard,
  type BrandTokens,
  type CalloutLayer,
  type CaptureSlot,
  type DesignDocument,
  type DeviceLayer,
  type GlossaryTerm,
  type IconName,
  type ImageLayer,
  type Layer,
  type LocaleDefinition,
  type LocalizedString,
  type Paint,
  type Provenance,
  type ResponsiveLayout,
  type ShapeLayer,
  type TextLayer,
  type Transform,
  type TranslationStatus,
  type VariantOverride,
} from '@appora/design-document';
import { resolveArtboardLayout } from './layout';
import { withVariantPatch, withoutVariantPatch } from './variants';

export type TextStylePatch = Partial<
  Pick<
    TextLayer,
    | 'fontFamily'
    | 'fontWeight'
    | 'fontSize'
    | 'lineHeight'
    | 'letterSpacing'
    | 'color'
    | 'align'
    | 'direction'
    | 'width'
    | 'height'
    | 'maxLines'
    | 'overflow'
    | 'autoFit'
    | 'minFontSize'
    | 'padding'
    | 'backgroundColor'
    | 'stringId'
  >
>;

export type ShapeStylePatch = Partial<
  Pick<ShapeLayer, 'shape' | 'fill' | 'radius' | 'stroke' | 'shadow' | 'icon' | 'width' | 'height'>
>;

export type ImageStylePatch = Partial<
  Pick<
    ImageLayer,
    'fit' | 'crop' | 'mask' | 'radius' | 'width' | 'height' | 'assetId' | 'filters' | 'redactions'
  >
>;

export type DeviceStylePatch = Partial<{
  fit: 'cover' | 'contain' | 'fill';
  orientation: 'portrait' | 'landscape';
  frameColor: string;
  showShadow: boolean;
  width: number;
  captureAssetId: string;
  filters: DeviceLayer['filters'];
  redactions: DeviceLayer['redactions'];
  perspective: DeviceLayer['perspective'];
}>;

export type TransformPatch = Partial<Transform>;

export type LayerGroupBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type DesignCommand =
  | { type: 'document.rename'; name: string }
  | { type: 'document.panorama.configure'; enabled: boolean }
  | { type: 'document.tokens.set'; tokens: BrandTokens }
  | { type: 'theme.apply'; tokens: BrandTokens }
  | { type: 'artboard.add'; artboard: Artboard; index?: number }
  | { type: 'artboard.delete'; artboardId: string }
  | { type: 'artboard.duplicate'; artboardId: string; newArtboardId: string; name?: string }
  | { type: 'artboard.rename'; artboardId: string; name: string }
  | { type: 'artboard.reorder'; artboardId: string; direction: 'left' | 'right' }
  | {
      type: 'artboard.panorama.set';
      artboardId: string;
      panorama?: { sliceIndex: number; sliceWidth: number };
    }
  | { type: 'artboard.capture.set'; artboardId: string; assetId: string }
  | { type: 'artboard.background.set'; artboardId: string; color: string }
  | {
      type: 'artboard.background.paint.set';
      artboardId: string;
      paint: Paint;
      provenance?: Provenance;
    }
  | { type: 'layer.provenance.set'; layerId: string; provenance?: Provenance }
  | {
      type: 'artboard.responsive.apply';
      artboardId: string;
      targetWidth: number;
      targetHeight: number;
    }
  | { type: 'artboard.devicePreset.set'; artboardId: string; presetId?: string }
  | { type: 'captureSlot.add'; slot: CaptureSlot }
  | { type: 'captureSlot.remove'; slotId: string }
  | {
      type: 'captureSlot.update';
      slotId: string;
      patch: Partial<
        Pick<
          CaptureSlot,
          | 'name'
          | 'platform'
          | 'family'
          | 'semanticKey'
          | 'required'
          | 'locale'
          | 'deviceId'
          | 'layerId'
        >
      >;
    }
  | { type: 'variant.add'; variant: VariantOverride }
  | { type: 'variant.remove'; variantId: string }
  | { type: 'variant.rename'; variantId: string; name: string }
  | {
      type: 'variant.patch.set';
      variantId: string;
      layerId: string;
      patch: Record<string, unknown>;
    }
  | {
      type: 'variant.patch.reset';
      variantId: string;
      layerId: string;
      properties?: string[];
    }
  | {
      type: 'layer.shared.set';
      layerId: string;
      shared: boolean;
      panorama?: boolean;
      artboardId?: string;
    }
  | { type: 'layer.panorama.set'; layerId: string; panorama: boolean; artboardId?: string }
  | { type: 'text.set'; layerId: string; text: string }
  | { type: 'text.style.set'; layerId: string; patch: TextStylePatch }
  | { type: 'layer.rename.set'; layerId: string; name: string }
  | { type: 'layer.transform.set'; layerId: string; patch: TransformPatch }
  | { type: 'layer.translate'; layerId: string; dx: number; dy: number }
  | { type: 'layer.size.set'; layerId: string; width?: number; height?: number }
  | { type: 'layer.opacity.set'; layerId: string; opacity: number }
  | { type: 'layer.visibility.set'; layerId: string; visible: boolean }
  | { type: 'layer.locked.set'; layerId: string; locked: boolean }
  | { type: 'layer.mirror.set'; layerId: string; mirror?: boolean }
  | { type: 'layer.add'; layer: Layer; artboardId?: string; index?: number }
  | { type: 'layer.delete'; layerId: string }
  | { type: 'layer.duplicate'; layerId: string; newLayerId: string; name?: string }
  | { type: 'layer.reorder'; layerId: string; direction: 'up' | 'down' }
  | {
      type: 'layer.group';
      artboardId: string;
      groupId: string;
      layerIds: string[];
      name?: string;
      box: LayerGroupBox;
    }
  | { type: 'layer.ungroup'; groupId: string }
  | { type: 'group.clip.set'; layerId: string; clip: boolean }
  | { type: 'guide.add'; artboardId: string; guideId: string; axis: 'x' | 'y'; position: number }
  | { type: 'guide.move'; artboardId: string; guideId: string; position: number }
  | { type: 'guide.remove'; artboardId: string; guideId: string }
  | { type: 'device.capture.set'; layerId: string; assetId: string }
  | { type: 'device.width.set'; layerId: string; width: number }
  | {
      type: 'device.frame.set';
      layerId: string;
      deviceId: string;
      deviceVersion: number;
      presetId?: string;
    }
  | { type: 'device.style.set'; layerId: string; patch: DeviceStylePatch }
  | { type: 'layer.layout.set'; layerId: string; patch: ResponsiveLayout }
  | { type: 'image.asset.set'; layerId: string; assetId: string }
  | { type: 'image.style.set'; layerId: string; patch: ImageStylePatch }
  | {
      type: 'callout.style.set';
      layerId: string;
      patch: Partial<
        Pick<
          CalloutLayer,
          | 'zoom'
          | 'shape'
          | 'cornerRadius'
          | 'borderColor'
          | 'borderWidth'
          | 'showConnector'
          | 'connectorColor'
          | 'label'
          | 'filters'
          | 'sourceLayerId'
          | 'sourceAssetId'
        >
      >;
    }
  | { type: 'shape.fill.set'; layerId: string; fill: ShapeLayer['fill'] }
  | { type: 'shape.style.set'; layerId: string; patch: ShapeStylePatch }
  | { type: 'captureSlot.asset.set'; slotId: string; assetId: string }
  | { type: 'localization.source.set'; sourceLocale: string }
  | { type: 'locale.add'; locale: LocaleDefinition }
  | {
      type: 'locale.update';
      localeId: string;
      patch: Partial<Omit<LocaleDefinition, 'id'>>;
    }
  | { type: 'locale.remove'; localeId: string }
  | {
      type: 'translation.set';
      id: string;
      key: string;
      locale: string;
      value: string;
      status?: TranslationStatus;
      direction?: 'ltr' | 'rtl';
    }
  | {
      type: 'translation.status.set';
      key: string;
      locale: string;
      status: TranslationStatus;
    }
  | { type: 'translation.remove'; key: string; locale: string }
  | { type: 'glossary.set'; glossary: GlossaryTerm[] };

export type DesignCommandType = DesignCommand['type'];

export class EditorCommandError extends Error {
  readonly code:
    | 'LAYER_NOT_FOUND'
    | 'ARTBOARD_NOT_FOUND'
    | 'WRONG_LAYER_TYPE'
    | 'INVALID_VALUE'
    | 'INVALID_SELECTION';

  constructor(code: EditorCommandError['code'], message: string) {
    super(message);
    this.name = 'EditorCommandError';
    this.code = code;
  }
}

type MutableLayer = Draft<Layer>;
type MutableArtboard = Draft<Artboard>;

type LayerLocation = {
  layers: MutableLayer[];
  index: number;
  artboard?: MutableArtboard;
};

function inspectLayers(
  layers: readonly MutableLayer[],
  layerId: string,
  artboard?: MutableArtboard,
): LayerLocation | undefined {
  for (let index = 0; index < layers.length; index += 1) {
    const layer = layers[index]!;
    if (layer.id === layerId) return { layers: layers as MutableLayer[], index, artboard };
    if (layer.type === 'group') {
      const found = inspectLayers(layer.children as MutableLayer[], layerId, artboard);
      if (found) return found;
    }
  }
  return undefined;
}

function findContainer(
  artboards: Draft<DesignDocument>['artboards'],
  sharedLayers: Draft<DesignDocument>['sharedLayers'],
  layerId: string,
): LayerLocation | undefined {
  const shared = inspectLayers(sharedLayers as MutableLayer[], layerId);
  if (shared) return shared;
  for (const artboard of artboards) {
    const found = inspectLayers(artboard.layers as MutableLayer[], layerId, artboard);
    if (found) return found;
  }
  return undefined;
}

function findDraftLayer(
  artboards: Draft<DesignDocument>['artboards'],
  sharedLayers: Draft<DesignDocument>['sharedLayers'],
  layerId: string,
): MutableLayer | undefined {
  return findContainer(artboards, sharedLayers, layerId)?.layers[
    findContainer(artboards, sharedLayers, layerId)!.index
  ];
}

function requireLayer(
  artboards: Draft<DesignDocument>['artboards'],
  sharedLayers: Draft<DesignDocument>['sharedLayers'],
  layerId: string,
): MutableLayer {
  const layer = findDraftLayer(artboards, sharedLayers, layerId);
  if (!layer) {
    throw new EditorCommandError('LAYER_NOT_FOUND', `Layer "${layerId}" does not exist.`);
  }
  return layer;
}

function requireArtboard(
  artboards: Draft<DesignDocument>['artboards'],
  artboardId: string,
): MutableArtboard {
  const artboard = artboards.find((candidate) => candidate.id === artboardId);
  if (!artboard) {
    throw new EditorCommandError('ARTBOARD_NOT_FOUND', `Artboard "${artboardId}" does not exist.`);
  }
  return artboard;
}

function requireText(layer: MutableLayer, layerId: string): Draft<TextLayer> {
  if (layer.type !== 'text') {
    throw new EditorCommandError(
      'WRONG_LAYER_TYPE',
      `Layer "${layerId}" is a ${layer.type} layer, not a text layer.`,
    );
  }
  return layer;
}

function requireShape(layer: MutableLayer, layerId: string): Draft<ShapeLayer> {
  if (layer.type !== 'shape') {
    throw new EditorCommandError(
      'WRONG_LAYER_TYPE',
      `Layer "${layerId}" is a ${layer.type} layer, not a shape layer.`,
    );
  }
  return layer;
}

function requireImage(layer: MutableLayer, layerId: string): Draft<ImageLayer> {
  if (layer.type !== 'image') {
    throw new EditorCommandError(
      'WRONG_LAYER_TYPE',
      `Layer "${layerId}" is a ${layer.type} layer, not an image layer.`,
    );
  }
  return layer;
}

function requirePositive(value: number, label: string): number {
  if (!Number.isFinite(value) || value <= 0) {
    throw new EditorCommandError('INVALID_VALUE', `${label} must be a positive number.`);
  }
  return value;
}

function requireVariant(
  variants: Draft<DesignDocument>['variants'],
  variantId: string,
): Draft<VariantOverride> {
  const variant = variants.find((candidate) => candidate.id === variantId);
  if (!variant) {
    throw new EditorCommandError('INVALID_VALUE', `Variant "${variantId}" does not exist.`);
  }
  return variant;
}

function sourceTextForKey(draft: Draft<DesignDocument>, key: string): string | undefined {
  let found: string | undefined;
  const inspect = (layers: readonly Draft<Layer>[]) => {
    for (const layer of layers) {
      if (found !== undefined) return;
      if (layer.type === 'text' && layer.stringId === key) {
        found = layer.text;
        return;
      }
      if (layer.type === 'group') inspect(layer.children as Draft<Layer>[]);
    }
  };
  inspect(draft.sharedLayers as Draft<Layer>[]);
  for (const artboard of draft.artboards) {
    inspect(artboard.layers as Draft<Layer>[]);
    if (found !== undefined) break;
  }
  return found;
}

function markTranslationsStale(draft: Draft<DesignDocument>, key: string): void {
  const sourceLocale = draft.localization?.sourceLocale ?? 'en-US';
  for (const row of draft.strings) {
    if (localizedStringKey(row) === key && row.locale !== sourceLocale) {
      row.status = 'stale';
    }
  }
}

function requireLocale(draft: Draft<DesignDocument>, localeId: string): Draft<LocaleDefinition> {
  const locale = draft.localization.locales.find((candidate) => candidate.id === localeId);
  if (!locale) {
    throw new EditorCommandError('INVALID_VALUE', `Locale "${localeId}" is not configured.`);
  }
  return locale;
}

function localeDirectionFor(localeId: string): 'ltr' | 'rtl' {
  const language = localeId.split('-')[0]?.toLowerCase() ?? '';
  return ['ar', 'fa', 'he', 'ps', 'ur', 'yi', 'dv', 'ku'].includes(language) ? 'rtl' : 'ltr';
}

function cloneLayerWithFreshIds(layer: MutableLayer, rootId?: string): Layer {
  const source = JSON.parse(JSON.stringify(layer)) as Layer;
  const walk = (candidate: Layer, isRoot: boolean): Layer => {
    const next: Layer = {
      ...candidate,
      id: isRoot && rootId ? rootId : createId('layer'),
    };
    if (next.type === 'group' && candidate.type === 'group') {
      next.children = candidate.children.map((child) => walk(child, false));
    }
    return next;
  };
  return walk(source, true);
}

function cloneLayerTree(layer: Layer): Layer {
  const copy: Layer = {
    ...(JSON.parse(JSON.stringify(layer)) as Layer),
    id: createId('layer'),
  };
  if (copy.type === 'group' && layer.type === 'group') {
    copy.children = layer.children.map((child) => cloneLayerTree(child));
  }
  return copy;
}

function cloneArtboardWithFreshIds(
  artboard: MutableArtboard,
  newArtboardId: string,
  name?: string,
): Artboard {
  return {
    ...(JSON.parse(JSON.stringify(artboard)) as Artboard),
    id: newArtboardId,
    name: (name ?? `${artboard.name} copy`).slice(0, 200),
    layers: artboard.layers.map((layer) => cloneLayerTree(layer as Layer)),
    guides: artboard.guides.map((guide) => ({ ...guide, id: createId('guide') })),
  };
}

function deviceLayerIds(layers: readonly Layer[]): string[] {
  const ids: string[] = [];
  for (const layer of layers) {
    if (layer.type === 'device') ids.push(layer.deviceId);
    if (layer.type === 'group') ids.push(...deviceLayerIds(layer.children));
  }
  return ids;
}

export function applyDesignCommand(
  document: DesignDocument,
  command: DesignCommand,
): DesignDocument {
  return produce(document, (draft) => {
    switch (command.type) {
      case 'document.rename': {
        const name = command.name.trim();
        if (!name) throw new EditorCommandError('INVALID_VALUE', 'Document name cannot be empty.');
        draft.name = name;
        return;
      }
      case 'document.panorama.configure': {
        let offset = 0;
        draft.artboards.forEach((artboard, index) => {
          if (command.enabled) {
            artboard.panorama = {
              sliceIndex: index,
              sliceWidth: artboard.width,
              offset,
            };
            offset += artboard.width;
          } else {
            delete artboard.panorama;
          }
        });
        if (!command.enabled) {
          for (const layer of draft.sharedLayers) layer.panorama = false;
        }
        return;
      }
      case 'document.tokens.set': {
        draft.tokens = JSON.parse(JSON.stringify(command.tokens)) as BrandTokens;
        return;
      }
      case 'theme.apply': {
        const applied = applyBrandTokens(
          current(draft as unknown as DesignDocument) as DesignDocument,
          command.tokens,
        );
        draft.tokens = JSON.parse(JSON.stringify(command.tokens)) as BrandTokens;
        draft.artboards = applied.document.artboards as Draft<DesignDocument>['artboards'];
        draft.sharedLayers = applied.document.sharedLayers as Draft<DesignDocument>['sharedLayers'];
        return;
      }
      case 'artboard.add': {
        const index =
          command.index === undefined
            ? draft.artboards.length
            : Math.max(0, Math.min(Math.trunc(command.index), draft.artboards.length));
        draft.artboards.splice(index, 0, JSON.parse(JSON.stringify(command.artboard)) as Artboard);
        return;
      }
      case 'artboard.delete': {
        if (draft.artboards.length <= 1) {
          throw new EditorCommandError(
            'INVALID_VALUE',
            'A document must keep at least one artboard.',
          );
        }
        const index = draft.artboards.findIndex((artboard) => artboard.id === command.artboardId);
        if (index === -1) {
          throw new EditorCommandError(
            'ARTBOARD_NOT_FOUND',
            `Artboard "${command.artboardId}" does not exist.`,
          );
        }
        draft.artboards.splice(index, 1);
        for (let slotIndex = draft.captureSlots.length - 1; slotIndex >= 0; slotIndex -= 1) {
          if (draft.captureSlots[slotIndex]?.artboardId === command.artboardId) {
            draft.captureSlots.splice(slotIndex, 1);
          }
        }
        return;
      }
      case 'artboard.duplicate': {
        const index = draft.artboards.findIndex((artboard) => artboard.id === command.artboardId);
        if (index === -1) {
          throw new EditorCommandError(
            'ARTBOARD_NOT_FOUND',
            `Artboard "${command.artboardId}" does not exist.`,
          );
        }
        const source = draft.artboards[index]!;
        const clone = cloneArtboardWithFreshIds(
          source,
          command.newArtboardId,
          command.name ?? `${source.name} copy`,
        );
        draft.artboards.splice(index + 1, 0, clone as MutableArtboard);
        const slots = draft.captureSlots.filter((slot) => slot.artboardId === command.artboardId);
        for (const slot of slots) {
          draft.captureSlots.push({
            ...(JSON.parse(JSON.stringify(slot)) as CaptureSlot),
            id: createId('slot'),
            artboardId: command.newArtboardId,
            name: `${slot.name} copy`.slice(0, 120),
          });
        }
        return;
      }
      case 'artboard.rename': {
        const name = command.name.trim();
        if (!name) throw new EditorCommandError('INVALID_VALUE', 'Artboard name cannot be empty.');
        requireArtboard(draft.artboards, command.artboardId).name = name.slice(0, 200);
        return;
      }
      case 'artboard.reorder': {
        const index = draft.artboards.findIndex((artboard) => artboard.id === command.artboardId);
        if (index === -1) {
          throw new EditorCommandError(
            'ARTBOARD_NOT_FOUND',
            `Artboard "${command.artboardId}" does not exist.`,
          );
        }
        const target = command.direction === 'left' ? index - 1 : index + 1;
        if (target < 0 || target >= draft.artboards.length) return;
        const [artboard] = draft.artboards.splice(index, 1);
        if (artboard) draft.artboards.splice(target, 0, artboard);
        return;
      }
      case 'artboard.panorama.set': {
        const artboard = requireArtboard(draft.artboards, command.artboardId);
        if (command.panorama) artboard.panorama = command.panorama;
        else delete artboard.panorama;
        return;
      }
      case 'artboard.capture.set': {
        const artboard = requireArtboard(draft.artboards, command.artboardId);
        const walk = (layers: MutableLayer[]) => {
          for (const layer of layers) {
            if (layer.type === 'device') layer.captureAssetId = command.assetId;
            if (layer.type === 'group') walk(layer.children as MutableLayer[]);
          }
        };
        walk(artboard.layers as MutableLayer[]);
        const frameDeviceIds = new Set(deviceLayerIds(artboard.layers as Layer[]));
        let slot = draft.captureSlots.find((candidate) => candidate.artboardId === artboard.id);
        if (!slot) {
          slot = draft.captureSlots.find(
            (candidate) => candidate.deviceId && frameDeviceIds.has(candidate.deviceId),
          );
        }
        if (slot) {
          slot.artboardId = artboard.id;
          slot.assetIds = [command.assetId];
        } else {
          draft.captureSlots.push({
            id: createId('slot'),
            artboardId: artboard.id,
            name: artboard.name.slice(0, 120),
            assetIds: [command.assetId],
            platform: 'universal',
          });
        }
        return;
      }
      case 'artboard.background.set': {
        const artboard = requireArtboard(draft.artboards, command.artboardId);
        artboard.background = { type: 'solid', color: command.color };
        delete artboard.backgroundToken;
        return;
      }
      case 'artboard.background.paint.set': {
        const artboard = requireArtboard(draft.artboards, command.artboardId);
        artboard.background = JSON.parse(JSON.stringify(command.paint)) as Paint;
        delete artboard.backgroundToken;
        if (command.provenance) artboard.backgroundProvenance = command.provenance;
        else delete artboard.backgroundProvenance;
        return;
      }
      case 'layer.provenance.set': {
        const layer = requireLayer(draft.artboards, draft.sharedLayers, command.layerId);
        if (command.provenance) layer.provenance = command.provenance;
        else delete layer.provenance;
        return;
      }
      case 'artboard.responsive.apply': {
        const artboard = requireArtboard(draft.artboards, command.artboardId);
        const width = Math.round(requirePositive(command.targetWidth, 'Target width'));
        const height = Math.round(requirePositive(command.targetHeight, 'Target height'));
        if (width > 16384 || height > 16384) {
          throw new EditorCommandError('INVALID_VALUE', 'Target size must be at most 16384px.');
        }
        const snapshot = JSON.parse(JSON.stringify(artboard)) as Artboard;
        const resolution = resolveArtboardLayout(snapshot, { width, height });
        artboard.width = resolution.artboard.width;
        artboard.height = resolution.artboard.height;
        artboard.layers = resolution.artboard.layers as Draft<Layer>[];
        return;
      }
      case 'artboard.devicePreset.set': {
        const artboard = requireArtboard(draft.artboards, command.artboardId);
        if (command.presetId) artboard.devicePresetId = command.presetId;
        else delete artboard.devicePresetId;
        return;
      }
      case 'captureSlot.add': {
        if (draft.captureSlots.some((slot) => slot.id === command.slot.id)) {
          throw new EditorCommandError(
            'INVALID_VALUE',
            `Capture slot "${command.slot.id}" already exists.`,
          );
        }
        draft.captureSlots.push(JSON.parse(JSON.stringify(command.slot)) as CaptureSlot);
        return;
      }
      case 'captureSlot.remove': {
        const index = draft.captureSlots.findIndex((slot) => slot.id === command.slotId);
        if (index !== -1) draft.captureSlots.splice(index, 1);
        return;
      }
      case 'captureSlot.update': {
        const slot = draft.captureSlots.find((candidate) => candidate.id === command.slotId);
        if (!slot) {
          throw new EditorCommandError(
            'LAYER_NOT_FOUND',
            `Capture slot "${command.slotId}" does not exist.`,
          );
        }
        for (const [key, value] of Object.entries(command.patch)) {
          if (value === undefined) delete (slot as Record<string, unknown>)[key];
          else (slot as Record<string, unknown>)[key] = value;
        }
        return;
      }
      case 'layer.shared.set': {
        const location = findContainer(draft.artboards, draft.sharedLayers, command.layerId);
        if (!location) {
          throw new EditorCommandError(
            'LAYER_NOT_FOUND',
            `Layer "${command.layerId}" does not exist.`,
          );
        }
        const layer = location.layers[location.index]!;
        if (command.shared) {
          if (!location.artboard) {
            if (command.panorama !== undefined) layer.panorama = command.panorama;
            return;
          }
          const panorama = command.panorama ?? layer.panorama;
          if (panorama) layer.transform.x += artboardPanoramaOffset(location.artboard);
          layer.panorama = panorama;
          location.layers.splice(location.index, 1);
          draft.sharedLayers.push(layer);
          return;
        }
        if (!location.artboard) {
          const target = command.artboardId
            ? requireArtboard(draft.artboards, command.artboardId)
            : draft.artboards[0]!;
          if (layer.panorama) layer.transform.x -= artboardPanoramaOffset(target);
          layer.panorama = false;
          location.layers.splice(location.index, 1);
          target.layers.push(layer);
          return;
        }
        layer.panorama = false;
        return;
      }
      case 'layer.panorama.set': {
        const location = findContainer(draft.artboards, draft.sharedLayers, command.layerId);
        if (!location) {
          throw new EditorCommandError(
            'LAYER_NOT_FOUND',
            `Layer "${command.layerId}" does not exist.`,
          );
        }
        if (location.artboard) {
          throw new EditorCommandError(
            'INVALID_VALUE',
            'Only set-level shared layers can use panorama coordinates.',
          );
        }
        const layer = location.layers[location.index]!;
        if (layer.panorama !== command.panorama && command.artboardId) {
          const artboard = requireArtboard(draft.artboards, command.artboardId);
          if (command.panorama) layer.transform.x += artboardPanoramaOffset(artboard);
          else layer.transform.x -= artboardPanoramaOffset(artboard);
        }
        layer.panorama = command.panorama;
        return;
      }
      case 'text.set': {
        const layer = requireText(
          requireLayer(draft.artboards, draft.sharedLayers, command.layerId),
          command.layerId,
        );
        if (layer.stringId && layer.text !== command.text) {
          markTranslationsStale(draft, layer.stringId);
        }
        layer.text = command.text;
        return;
      }
      case 'text.style.set': {
        const layer = requireText(
          requireLayer(draft.artboards, draft.sharedLayers, command.layerId),
          command.layerId,
        );
        if (command.patch.stringId !== undefined && command.patch.stringId !== layer.stringId) {
          // Rebinding changes the source text for every translation of the new key.
          markTranslationsStale(draft, command.patch.stringId);
        }
        Object.assign(layer, command.patch);
        if (layer.bindings) {
          const next = { ...layer.bindings };
          if (command.patch.color !== undefined) delete next.color;
          if (
            command.patch.fontFamily !== undefined ||
            command.patch.fontWeight !== undefined ||
            command.patch.fontSize !== undefined ||
            command.patch.lineHeight !== undefined
          ) {
            delete next.typography;
          }
          if (Object.keys(next).length === 0) delete layer.bindings;
          else layer.bindings = next;
        }
        return;
      }
      case 'layer.rename.set': {
        const name = command.name.trim();
        if (!name) throw new EditorCommandError('INVALID_VALUE', 'Layer name cannot be empty.');
        const layer = requireLayer(draft.artboards, draft.sharedLayers, command.layerId);
        layer.name = name.slice(0, 200);
        return;
      }
      case 'layer.transform.set': {
        const layer = requireLayer(draft.artboards, draft.sharedLayers, command.layerId);
        if (command.patch.scaleX !== undefined) requirePositive(command.patch.scaleX, 'Scale X');
        if (command.patch.scaleY !== undefined) requirePositive(command.patch.scaleY, 'Scale Y');
        Object.assign(layer.transform, command.patch);
        return;
      }
      case 'layer.translate': {
        const layer = requireLayer(draft.artboards, draft.sharedLayers, command.layerId);
        layer.transform.x += command.dx;
        layer.transform.y += command.dy;
        return;
      }
      case 'layer.size.set': {
        const layer = requireLayer(draft.artboards, draft.sharedLayers, command.layerId);
        if (command.width !== undefined) layer.width = requirePositive(command.width, 'Width');
        if (command.height !== undefined) {
          const height = requirePositive(command.height, 'Height');
          if (layer.type === 'device') {
            // Device height is derived from the frame and width; the inspector
            // only exposes width. Keep the stored value untouched.
          } else {
            layer.height = height;
          }
        }
        return;
      }
      case 'layer.opacity.set': {
        if (command.opacity < 0 || command.opacity > 1) {
          throw new EditorCommandError('INVALID_VALUE', 'Opacity must be between 0 and 1.');
        }
        const layer = requireLayer(draft.artboards, draft.sharedLayers, command.layerId);
        layer.opacity = command.opacity;
        return;
      }
      case 'layer.visibility.set': {
        const layer = requireLayer(draft.artboards, draft.sharedLayers, command.layerId);
        layer.visible = command.visible;
        return;
      }
      case 'layer.locked.set': {
        const layer = requireLayer(draft.artboards, draft.sharedLayers, command.layerId);
        layer.locked = command.locked;
        return;
      }
      case 'layer.mirror.set': {
        const layer = requireLayer(draft.artboards, draft.sharedLayers, command.layerId);
        if (command.mirror === undefined) delete layer.mirror;
        else layer.mirror = command.mirror;
        return;
      }
      case 'layer.add': {
        const target = command.artboardId
          ? requireArtboard(draft.artboards, command.artboardId).layers
          : draft.sharedLayers;
        const index =
          command.index === undefined
            ? target.length
            : Math.max(0, Math.min(Math.trunc(command.index), target.length));
        target.splice(index, 0, JSON.parse(JSON.stringify(command.layer)) as Layer);
        return;
      }
      case 'layer.delete': {
        const location = findContainer(draft.artboards, draft.sharedLayers, command.layerId);
        if (!location) {
          throw new EditorCommandError(
            'LAYER_NOT_FOUND',
            `Layer "${command.layerId}" does not exist.`,
          );
        }
        location.layers.splice(location.index, 1);
        return;
      }
      case 'layer.duplicate': {
        const location = findContainer(draft.artboards, draft.sharedLayers, command.layerId);
        if (!location) {
          throw new EditorCommandError(
            'LAYER_NOT_FOUND',
            `Layer "${command.layerId}" does not exist.`,
          );
        }
        const source = location.layers[location.index]!;
        const clone = cloneLayerWithFreshIds(source, command.newLayerId);
        clone.name = (command.name ?? `${source.name} copy`).slice(0, 200);
        location.layers.splice(location.index + 1, 0, clone as MutableLayer);
        return;
      }
      case 'layer.reorder': {
        const location = findContainer(draft.artboards, draft.sharedLayers, command.layerId);
        if (!location) {
          throw new EditorCommandError(
            'LAYER_NOT_FOUND',
            `Layer "${command.layerId}" does not exist.`,
          );
        }
        const targetIndex = command.direction === 'up' ? location.index + 1 : location.index - 1;
        if (targetIndex < 0 || targetIndex >= location.layers.length) return;
        const [layer] = location.layers.splice(location.index, 1);
        if (layer) location.layers.splice(targetIndex, 0, layer);
        return;
      }
      case 'layer.group': {
        const artboard = requireArtboard(draft.artboards, command.artboardId);
        const selected = command.layerIds
          .map((id) => {
            const index = artboard.layers.findIndex((layer) => layer.id === id);
            return index === -1 ? null : { index, layer: artboard.layers[index]! };
          })
          .filter((entry): entry is { index: number; layer: MutableLayer } => entry !== null)
          .sort((a, b) => a.index - b.index);
        if (selected.length < 2) {
          throw new EditorCommandError(
            'INVALID_SELECTION',
            'Select at least two top-level layers to group.',
          );
        }
        const insertAt = selected[0]!.index;
        const children = selected.map((entry) => {
          const layer = entry.layer;
          layer.transform.x -= command.box.x;
          layer.transform.y -= command.box.y;
          return layer;
        });
        for (const entry of [...selected].sort((a, b) => b.index - a.index)) {
          artboard.layers.splice(entry.index, 1);
        }
        const group: Layer = {
          id: command.groupId,
          name: (command.name ?? 'Group').slice(0, 200),
          type: 'group',
          visible: true,
          locked: false,
          opacity: 1,
          panorama: false,
          transform: { x: command.box.x, y: command.box.y, rotation: 0, scaleX: 1, scaleY: 1 },
          width: requirePositive(command.box.width, 'Group width'),
          height: requirePositive(command.box.height, 'Group height'),
          clip: false,
          children: children.map((child) => JSON.parse(JSON.stringify(child)) as Layer),
        };
        artboard.layers.splice(
          Math.min(insertAt, artboard.layers.length),
          0,
          group as MutableLayer,
        );
        return;
      }
      case 'layer.ungroup': {
        const location = findContainer(draft.artboards, draft.sharedLayers, command.groupId);
        if (!location) {
          throw new EditorCommandError(
            'LAYER_NOT_FOUND',
            `Group "${command.groupId}" does not exist.`,
          );
        }
        const group = location.layers[location.index]!;
        if (group.type !== 'group') {
          throw new EditorCommandError(
            'WRONG_LAYER_TYPE',
            `Layer "${command.groupId}" is not a group.`,
          );
        }
        const children = group.children.map((child) => {
          child.transform.x += group.transform.x;
          child.transform.y += group.transform.y;
          return child;
        });
        location.layers.splice(location.index, 1, ...(children as MutableLayer[]));
        return;
      }
      case 'group.clip.set': {
        const layer = requireLayer(draft.artboards, draft.sharedLayers, command.layerId);
        if (layer.type !== 'group') {
          throw new EditorCommandError(
            'WRONG_LAYER_TYPE',
            `Layer "${command.layerId}" is not a group.`,
          );
        }
        layer.clip = command.clip;
        return;
      }
      case 'guide.add': {
        const artboard = requireArtboard(draft.artboards, command.artboardId);
        artboard.guides.push({
          id: command.guideId,
          axis: command.axis,
          position: command.position,
        });
        return;
      }
      case 'guide.move': {
        const artboard = requireArtboard(draft.artboards, command.artboardId);
        const guide = artboard.guides.find((candidate) => candidate.id === command.guideId);
        if (!guide) {
          throw new EditorCommandError(
            'LAYER_NOT_FOUND',
            `Guide "${command.guideId}" does not exist.`,
          );
        }
        guide.position = command.position;
        return;
      }
      case 'guide.remove': {
        const artboard = requireArtboard(draft.artboards, command.artboardId);
        const index = artboard.guides.findIndex((candidate) => candidate.id === command.guideId);
        if (index !== -1) artboard.guides.splice(index, 1);
        return;
      }
      case 'device.capture.set': {
        const layer = requireLayer(draft.artboards, draft.sharedLayers, command.layerId);
        if (layer.type !== 'device') {
          throw new EditorCommandError(
            'WRONG_LAYER_TYPE',
            `Layer "${command.layerId}" is not a device layer.`,
          );
        }
        layer.captureAssetId = command.assetId;
        return;
      }
      case 'device.width.set': {
        const layer = requireLayer(draft.artboards, draft.sharedLayers, command.layerId);
        if (layer.type !== 'device') {
          throw new EditorCommandError(
            'WRONG_LAYER_TYPE',
            `Layer "${command.layerId}" is not a device layer.`,
          );
        }
        layer.width = requirePositive(command.width, 'Device width');
        return;
      }
      case 'device.frame.set': {
        const layer = requireLayer(draft.artboards, draft.sharedLayers, command.layerId);
        if (layer.type !== 'device') {
          throw new EditorCommandError(
            'WRONG_LAYER_TYPE',
            `Layer "${command.layerId}" is not a device layer.`,
          );
        }
        if (!command.deviceId) {
          throw new EditorCommandError('INVALID_VALUE', 'Device frame id cannot be empty.');
        }
        // Only the visual frame changes: the capture binding, width and fit
        // stay exactly as they were.
        layer.deviceId = command.deviceId;
        layer.deviceVersion = command.deviceVersion;
        if (command.presetId) layer.presetId = command.presetId;
        else delete layer.presetId;
        return;
      }
      case 'layer.layout.set': {
        const layer = requireLayer(draft.artboards, draft.sharedLayers, command.layerId);
        const layout: Record<string, unknown> = { ...(layer.layout ?? {}) };
        for (const [key, value] of Object.entries(command.patch)) {
          if (value === undefined) delete layout[key];
          else layout[key] = value;
        }
        layer.layout = layout as NonNullable<typeof layer.layout>;
        return;
      }
      case 'device.style.set': {
        const layer = requireLayer(draft.artboards, draft.sharedLayers, command.layerId);
        if (layer.type !== 'device') {
          throw new EditorCommandError(
            'WRONG_LAYER_TYPE',
            `Layer "${command.layerId}" is not a device layer.`,
          );
        }
        const { width, ...rest } = command.patch;
        if (width !== undefined) layer.width = requirePositive(width, 'Device width');
        Object.assign(layer, rest);
        return;
      }
      case 'image.asset.set': {
        const layer = requireImage(
          requireLayer(draft.artboards, draft.sharedLayers, command.layerId),
          command.layerId,
        );
        layer.assetId = command.assetId;
        return;
      }
      case 'image.style.set': {
        const layer = requireImage(
          requireLayer(draft.artboards, draft.sharedLayers, command.layerId),
          command.layerId,
        );
        const { width, height, ...rest } = command.patch;
        if (width !== undefined) layer.width = requirePositive(width, 'Width');
        if (height !== undefined) layer.height = requirePositive(height, 'Height');
        Object.assign(layer, rest);
        if (layer.bindings && command.patch.radius !== undefined) {
          const { radius: _radius, ...remaining } = layer.bindings;
          if (Object.keys(remaining).length === 0) delete layer.bindings;
          else layer.bindings = remaining;
        }
        return;
      }
      case 'callout.style.set': {
        const layer = requireLayer(draft.artboards, draft.sharedLayers, command.layerId);
        if (layer.type !== 'callout') {
          throw new EditorCommandError(
            'WRONG_LAYER_TYPE',
            `Layer "${command.layerId}" is not a callout layer.`,
          );
        }
        Object.assign(layer, command.patch);
        return;
      }
      case 'shape.fill.set': {
        const layer = requireShape(
          requireLayer(draft.artboards, draft.sharedLayers, command.layerId),
          command.layerId,
        );
        layer.fill = command.fill;
        if (layer.bindings) {
          const { fill: _fill, ...rest } = layer.bindings;
          if (Object.keys(rest).length === 0) delete layer.bindings;
          else layer.bindings = rest;
        }
        return;
      }
      case 'shape.style.set': {
        const layer = requireShape(
          requireLayer(draft.artboards, draft.sharedLayers, command.layerId),
          command.layerId,
        );
        const { width, height, ...rest } = command.patch;
        if (width !== undefined) layer.width = requirePositive(width, 'Width');
        if (height !== undefined) layer.height = requirePositive(height, 'Height');
        Object.assign(layer, rest);
        if (layer.bindings) {
          const next = { ...layer.bindings };
          if (command.patch.fill !== undefined) delete next.fill;
          if (command.patch.radius !== undefined) delete next.radius;
          if (Object.keys(next).length === 0) delete layer.bindings;
          else layer.bindings = next;
        }
        return;
      }
      case 'captureSlot.asset.set': {
        const slot = draft.captureSlots.find((candidate) => candidate.id === command.slotId);
        if (!slot) {
          throw new EditorCommandError(
            'LAYER_NOT_FOUND',
            `Capture slot "${command.slotId}" does not exist.`,
          );
        }
        if (!slot.assetIds.includes(command.assetId)) {
          slot.assetIds = [command.assetId];
        }
        return;
      }
      case 'localization.source.set': {
        if (!command.sourceLocale.trim()) {
          throw new EditorCommandError('INVALID_VALUE', 'Source locale cannot be empty.');
        }
        draft.localization.sourceLocale = command.sourceLocale;
        if (!draft.localization.locales.some((locale) => locale.id === command.sourceLocale)) {
          draft.localization.locales.push({
            id: command.sourceLocale,
            name: command.sourceLocale,
            nativeName: command.sourceLocale,
            direction: localeDirectionFor(command.sourceLocale),
            enabled: true,
            mirrorLayout: false,
            storeLocales: {
              'apple-app-store': command.sourceLocale,
              'google-play': command.sourceLocale,
            },
          });
        }
        return;
      }
      case 'locale.add': {
        if (draft.localization.locales.some((locale) => locale.id === command.locale.id)) {
          throw new EditorCommandError(
            'INVALID_VALUE',
            `Locale "${command.locale.id}" already exists.`,
          );
        }
        draft.localization.locales.push(
          JSON.parse(JSON.stringify(command.locale)) as LocaleDefinition,
        );
        return;
      }
      case 'locale.update': {
        const locale = requireLocale(draft, command.localeId);
        const patch = command.patch;
        if (patch.enabled === false && command.localeId === draft.localization.sourceLocale) {
          throw new EditorCommandError('INVALID_VALUE', 'The source locale cannot be disabled.');
        }
        if (patch.direction && patch.direction !== locale.direction) {
          for (const row of draft.strings) {
            if (row.locale === command.localeId) row.direction = patch.direction;
          }
        }
        Object.assign(locale, JSON.parse(JSON.stringify(patch)) as typeof patch);
        return;
      }
      case 'locale.remove': {
        if (command.localeId === draft.localization.sourceLocale) {
          throw new EditorCommandError('INVALID_VALUE', 'The source locale cannot be removed.');
        }
        draft.localization.locales = draft.localization.locales.filter(
          (locale) => locale.id !== command.localeId,
        );
        draft.strings = draft.strings.filter((row) => row.locale !== command.localeId);
        draft.variants = draft.variants.filter((variant) => variant.locale !== command.localeId);
        draft.captureSlots = draft.captureSlots.filter((slot) => slot.locale !== command.localeId);
        return;
      }
      case 'translation.set': {
        if (command.locale === draft.localization.sourceLocale) {
          throw new EditorCommandError(
            'INVALID_VALUE',
            'Source text is edited on the design layer, not as a translation.',
          );
        }
        const locale = requireLocale(draft, command.locale);
        const existing = draft.strings.find(
          (row) =>
            localizedStringKey(row as LocalizedString) === command.key &&
            row.locale === command.locale,
        );
        const sourceText = sourceTextForKey(draft, command.key);
        const direction = command.direction ?? locale.direction;
        const now = new Date().toISOString();
        if (existing) {
          const changed = existing.value !== command.value;
          existing.value = command.value;
          existing.direction = direction;
          existing.sourceText = sourceText ?? existing.sourceText;
          existing.updatedAt = now;
          if (command.status !== undefined && !changed) existing.status = command.status;
          else if (changed) {
            existing.status = command.value.trim() === '' ? 'draft' : (command.status ?? 'draft');
          }
          return;
        }
        draft.strings.push({
          id: command.id,
          key: command.key,
          value: command.value,
          locale: command.locale,
          direction,
          status: command.status ?? (command.value.trim() === '' ? 'draft' : 'draft'),
          ...(sourceText !== undefined ? { sourceText } : {}),
          updatedAt: now,
        });
        return;
      }
      case 'translation.status.set': {
        const row = draft.strings.find(
          (candidate) =>
            localizedStringKey(candidate as LocalizedString) === command.key &&
            candidate.locale === command.locale,
        );
        if (!row) {
          throw new EditorCommandError(
            'INVALID_VALUE',
            `No translation exists for "${command.key}" in ${command.locale}.`,
          );
        }
        row.status = command.status;
        if (command.status === 'reviewed') {
          const sourceText = sourceTextForKey(draft, command.key);
          if (sourceText !== undefined) row.sourceText = sourceText;
        }
        row.updatedAt = new Date().toISOString();
        return;
      }
      case 'translation.remove': {
        draft.strings = draft.strings.filter(
          (row) =>
            !(
              localizedStringKey(row as LocalizedString) === command.key &&
              row.locale === command.locale
            ),
        );
        return;
      }
      case 'glossary.set': {
        draft.localization.glossary = JSON.parse(
          JSON.stringify(command.glossary),
        ) as GlossaryTerm[];
        return;
      }
      case 'variant.add': {
        if (draft.variants.some((variant) => variant.id === command.variant.id)) {
          throw new EditorCommandError(
            'INVALID_VALUE',
            `Variant "${command.variant.id}" already exists.`,
          );
        }
        draft.variants.push(JSON.parse(JSON.stringify(command.variant)) as VariantOverride);
        return;
      }
      case 'variant.remove': {
        const index = draft.variants.findIndex((variant) => variant.id === command.variantId);
        if (index !== -1) draft.variants.splice(index, 1);
        return;
      }
      case 'variant.rename': {
        const name = command.name.trim();
        if (!name) throw new EditorCommandError('INVALID_VALUE', 'Variant name cannot be empty.');
        requireVariant(draft.variants, command.variantId).name = name.slice(0, 120);
        return;
      }
      case 'variant.patch.set': {
        const variant = requireVariant(draft.variants, command.variantId);
        if (Object.keys(command.patch).length === 0) return;
        const snapshot = JSON.parse(JSON.stringify(variant)) as VariantOverride;
        const next = withVariantPatch(snapshot, command.layerId, command.patch);
        variant.layerPatches = next.layerPatches as Draft<VariantOverride>['layerPatches'];
        return;
      }
      case 'variant.patch.reset': {
        const variant = requireVariant(draft.variants, command.variantId);
        const snapshot = JSON.parse(JSON.stringify(variant)) as VariantOverride;
        const next = withoutVariantPatch(snapshot, command.layerId, command.properties);
        variant.layerPatches = next.layerPatches as Draft<VariantOverride>['layerPatches'];
        return;
      }
    }
  });
}

export function commandLabel(command: DesignCommand): string {
  switch (command.type) {
    case 'document.rename':
      return 'Rename project';
    case 'document.panorama.configure':
      return 'Configure panorama';
    case 'document.tokens.set':
      return 'Update brand tokens';
    case 'theme.apply':
      return 'Apply brand kit';
    case 'artboard.add':
      return 'Add artboard';
    case 'artboard.delete':
      return 'Delete artboard';
    case 'artboard.duplicate':
      return 'Duplicate artboard';
    case 'artboard.rename':
      return 'Rename artboard';
    case 'artboard.reorder':
      return 'Reorder artboard';
    case 'artboard.panorama.set':
      return 'Change panorama slice';
    case 'artboard.capture.set':
      return 'Replace capture';
    case 'artboard.background.set':
      return 'Change background';
    case 'artboard.responsive.apply':
      return 'Adapt layout';
    case 'artboard.devicePreset.set':
      return 'Change device preset';
    case 'captureSlot.add':
      return 'Add capture slot';
    case 'captureSlot.remove':
      return 'Remove capture slot';
    case 'captureSlot.update':
      return 'Update capture slot';
    case 'variant.add':
      return 'Add device variant';
    case 'variant.remove':
      return 'Remove device variant';
    case 'variant.rename':
      return 'Rename device variant';
    case 'variant.patch.set':
      return 'Override variant property';
    case 'variant.patch.reset':
      return 'Reset variant override';
    case 'layer.shared.set':
      return 'Change layer scope';
    case 'layer.panorama.set':
      return 'Change panorama mode';
    case 'text.set':
      return 'Edit text';
    case 'text.style.set':
      return 'Change typography';
    case 'layer.transform.set':
    case 'layer.translate':
      return 'Move layer';
    case 'layer.size.set':
      return 'Resize layer';
    case 'layer.opacity.set':
      return 'Change opacity';
    case 'layer.visibility.set':
      return 'Toggle visibility';
    case 'layer.locked.set':
      return 'Lock layer';
    case 'layer.mirror.set':
      return 'Change RTL mirroring';
    case 'layer.rename.set':
      return 'Rename layer';
    case 'layer.add':
      return 'Add layer';
    case 'layer.delete':
      return 'Delete layer';
    case 'layer.duplicate':
      return 'Duplicate layer';
    case 'layer.reorder':
      return 'Reorder layer';
    case 'layer.group':
      return 'Group layers';
    case 'layer.ungroup':
      return 'Ungroup layers';
    case 'group.clip.set':
      return 'Change group clipping';
    case 'guide.add':
      return 'Add guide';
    case 'guide.move':
      return 'Move guide';
    case 'guide.remove':
      return 'Remove guide';
    case 'device.capture.set':
    case 'image.asset.set':
    case 'captureSlot.asset.set':
      return 'Replace capture';
    case 'device.width.set':
    case 'device.style.set':
      return 'Resize device';
    case 'device.frame.set':
      return 'Change device frame';
    case 'layer.layout.set':
      return 'Change layout constraints';
    case 'image.style.set':
      return 'Change image';
    case 'callout.style.set':
      return 'Change callout';
    case 'shape.fill.set':
    case 'shape.style.set':
      return 'Change shape';
    case 'localization.source.set':
      return 'Change source language';
    case 'locale.add':
      return 'Add locale';
    case 'locale.update':
      return 'Update locale';
    case 'locale.remove':
      return 'Remove locale';
    case 'translation.set':
      return 'Edit translation';
    case 'translation.status.set':
      return 'Change translation status';
    case 'translation.remove':
      return 'Remove translation';
    case 'glossary.set':
      return 'Update glossary';
    case 'artboard.background.paint.set':
      return 'Change background';
    case 'layer.provenance.set':
      return 'Update provenance';
  }
}

export function commandMergeKey(command: DesignCommand): string | undefined {
  if (command.type === 'text.set') return `text:${command.layerId}`;
  if (command.type === 'layer.translate') return `translate:${command.layerId}`;
  if (command.type === 'layer.transform.set') return `transform:${command.layerId}`;
  if (command.type === 'text.style.set') return `text-style:${command.layerId}`;
  if (command.type === 'layer.opacity.set') return `opacity:${command.layerId}`;
  if (command.type === 'layer.layout.set') return `layout:${command.layerId}`;
  if (command.type === 'variant.patch.set') {
    return `variant-patch:${command.variantId}:${command.layerId}`;
  }
  if (command.type === 'translation.set') {
    return `translation:${command.key}:${command.locale}`;
  }
  if (command.type === 'locale.update') return `locale:${command.localeId}`;
  if (command.type === 'glossary.set') return 'glossary';
  return undefined;
}

/** Convenience builders used by the inspector and keyboard shortcuts. */
export function makeIconLayer(
  id: string,
  name: string,
  icon: IconName,
  props: Partial<Omit<ShapeLayer, 'id' | 'name' | 'type' | 'shape' | 'icon'>> & {
    width: number;
    height: number;
  },
): ShapeLayer {
  return {
    id,
    name,
    type: 'shape',
    shape: 'icon',
    icon,
    visible: true,
    locked: false,
    opacity: 1,
    panorama: false,
    transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
    fill: { type: 'solid', color: '#FFFFFF' },
    radius: 0,
    ...props,
  };
}
