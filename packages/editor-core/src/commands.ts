import { produce, type Draft } from 'immer';
import type {
  DesignDocument,
  Layer,
  ShapeLayer,
  TextLayer,
  Transform,
} from '@appora/design-document';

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
  >
>;

export type TransformPatch = Partial<Transform>;

export type DesignCommand =
  | { type: 'document.rename'; name: string }
  | { type: 'text.set'; layerId: string; text: string }
  | { type: 'text.style.set'; layerId: string; patch: TextStylePatch }
  | { type: 'layer.rename.set'; layerId: string; name: string }
  | { type: 'layer.transform.set'; layerId: string; patch: TransformPatch }
  | { type: 'layer.translate'; layerId: string; dx: number; dy: number }
  | { type: 'layer.opacity.set'; layerId: string; opacity: number }
  | { type: 'layer.visibility.set'; layerId: string; visible: boolean }
  | { type: 'layer.locked.set'; layerId: string; locked: boolean }
  | { type: 'device.capture.set'; layerId: string; assetId: string }
  | { type: 'device.width.set'; layerId: string; width: number }
  | { type: 'image.asset.set'; layerId: string; assetId: string }
  | { type: 'shape.fill.set'; layerId: string; fill: ShapeLayer['fill'] }
  | { type: 'captureSlot.asset.set'; slotId: string; assetId: string };

export type DesignCommandType = DesignCommand['type'];

export class EditorCommandError extends Error {
  readonly code: 'LAYER_NOT_FOUND' | 'WRONG_LAYER_TYPE' | 'INVALID_VALUE';

  constructor(code: EditorCommandError['code'], message: string) {
    super(message);
    this.name = 'EditorCommandError';
    this.code = code;
  }
}

type MutableLayer = Draft<Layer>;

function findDraftLayer(
  artboards: Draft<DesignDocument>['artboards'],
  sharedLayers: Draft<DesignDocument>['sharedLayers'],
  layerId: string,
): MutableLayer | undefined {
  const inspect = (layers: readonly MutableLayer[]): MutableLayer | undefined => {
    for (const layer of layers) {
      if (layer.id === layerId) return layer;
      if (layer.type === 'group') {
        const found = inspect(layer.children as MutableLayer[]);
        if (found) return found;
      }
    }
    return undefined;
  };

  const shared = inspect(sharedLayers as MutableLayer[]);
  if (shared) return shared;
  for (const artboard of artboards) {
    const found = inspect(artboard.layers as MutableLayer[]);
    if (found) return found;
  }
  return undefined;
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

function requireText(layer: MutableLayer, layerId: string): Draft<TextLayer> {
  if (layer.type !== 'text') {
    throw new EditorCommandError(
      'WRONG_LAYER_TYPE',
      `Layer "${layerId}" is a ${layer.type} layer, not a text layer.`,
    );
  }
  return layer;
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
      case 'text.set': {
        const layer = requireText(
          requireLayer(draft.artboards, draft.sharedLayers, command.layerId),
          command.layerId,
        );
        layer.text = command.text;
        return;
      }
      case 'text.style.set': {
        const layer = requireText(
          requireLayer(draft.artboards, draft.sharedLayers, command.layerId),
          command.layerId,
        );
        Object.assign(layer, command.patch);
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
        Object.assign(layer.transform, command.patch);
        return;
      }
      case 'layer.translate': {
        const layer = requireLayer(draft.artboards, draft.sharedLayers, command.layerId);
        layer.transform.x += command.dx;
        layer.transform.y += command.dy;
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
        if (command.width <= 0) {
          throw new EditorCommandError('INVALID_VALUE', 'Device width must be positive.');
        }
        const layer = requireLayer(draft.artboards, draft.sharedLayers, command.layerId);
        if (layer.type !== 'device') {
          throw new EditorCommandError(
            'WRONG_LAYER_TYPE',
            `Layer "${command.layerId}" is not a device layer.`,
          );
        }
        layer.width = command.width;
        return;
      }
      case 'image.asset.set': {
        const layer = requireLayer(draft.artboards, draft.sharedLayers, command.layerId);
        if (layer.type !== 'image') {
          throw new EditorCommandError(
            'WRONG_LAYER_TYPE',
            `Layer "${command.layerId}" is not an image layer.`,
          );
        }
        layer.assetId = command.assetId;
        return;
      }
      case 'shape.fill.set': {
        const layer = requireLayer(draft.artboards, draft.sharedLayers, command.layerId);
        if (layer.type !== 'shape') {
          throw new EditorCommandError(
            'WRONG_LAYER_TYPE',
            `Layer "${command.layerId}" is not a shape layer.`,
          );
        }
        layer.fill = command.fill;
        return;
      }
      case 'captureSlot.asset.set': {
        const slot = draft.captureSlots.find((candidate) => candidate.id === command.slotId);
        if (!slot) {
          throw new EditorCommandError('LAYER_NOT_FOUND', `Capture slot "${command.slotId}" does not exist.`);
        }
        if (!slot.assetIds.includes(command.assetId)) {
          slot.assetIds = [command.assetId];
        }
        return;
      }
    }
  });
}

export function commandLabel(command: DesignCommand): string {
  switch (command.type) {
    case 'document.rename':
      return 'Rename project';
    case 'text.set':
      return 'Edit text';
    case 'text.style.set':
      return 'Change typography';
    case 'layer.transform.set':
    case 'layer.translate':
      return 'Move layer';
    case 'layer.opacity.set':
      return 'Change opacity';
    case 'layer.visibility.set':
      return 'Toggle visibility';
    case 'layer.locked.set':
      return 'Lock layer';
    case 'layer.rename.set':
      return 'Rename layer';
    case 'device.capture.set':
    case 'image.asset.set':
    case 'captureSlot.asset.set':
      return 'Replace capture';
    case 'device.width.set':
      return 'Resize device';
    case 'shape.fill.set':
      return 'Change fill';
  }
}

export function commandMergeKey(command: DesignCommand): string | undefined {
  if (command.type === 'text.set') return `text:${command.layerId}`;
  if (command.type === 'layer.translate') return `translate:${command.layerId}`;
  if (command.type === 'layer.transform.set') return `transform:${command.layerId}`;
  return undefined;
}
