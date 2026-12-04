import { produce, type Draft } from 'immer';
import {
  createId,
  type Artboard,
  type DesignDocument,
  type IconName,
  type ImageLayer,
  type Layer,
  type ShapeLayer,
  type TextLayer,
  type Transform,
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
    | 'padding'
    | 'backgroundColor'
  >
>;

export type ShapeStylePatch = Partial<
  Pick<ShapeLayer, 'shape' | 'fill' | 'radius' | 'stroke' | 'shadow' | 'icon' | 'width' | 'height'>
>;

export type ImageStylePatch = Partial<
  Pick<ImageLayer, 'fit' | 'crop' | 'mask' | 'radius' | 'width' | 'height' | 'assetId'>
>;

export type DeviceStylePatch = Partial<{
  fit: 'cover' | 'contain' | 'fill';
  orientation: 'portrait' | 'landscape';
  frameColor: string;
  showShadow: boolean;
  width: number;
  captureAssetId: string;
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
  | { type: 'artboard.background.set'; artboardId: string; color: string }
  | { type: 'text.set'; layerId: string; text: string }
  | { type: 'text.style.set'; layerId: string; patch: TextStylePatch }
  | { type: 'layer.rename.set'; layerId: string; name: string }
  | { type: 'layer.transform.set'; layerId: string; patch: TransformPatch }
  | { type: 'layer.translate'; layerId: string; dx: number; dy: number }
  | { type: 'layer.size.set'; layerId: string; width?: number; height?: number }
  | { type: 'layer.opacity.set'; layerId: string; opacity: number }
  | { type: 'layer.visibility.set'; layerId: string; visible: boolean }
  | { type: 'layer.locked.set'; layerId: string; locked: boolean }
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
  | { type: 'device.style.set'; layerId: string; patch: DeviceStylePatch }
  | { type: 'image.asset.set'; layerId: string; assetId: string }
  | { type: 'image.style.set'; layerId: string; patch: ImageStylePatch }
  | { type: 'shape.fill.set'; layerId: string; fill: ShapeLayer['fill'] }
  | { type: 'shape.style.set'; layerId: string; patch: ShapeStylePatch }
  | { type: 'captureSlot.asset.set'; slotId: string; assetId: string };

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
      case 'artboard.background.set': {
        const artboard = requireArtboard(draft.artboards, command.artboardId);
        artboard.background = { type: 'solid', color: command.color };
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
        return;
      }
      case 'shape.fill.set': {
        const layer = requireShape(
          requireLayer(draft.artboards, draft.sharedLayers, command.layerId),
          command.layerId,
        );
        layer.fill = command.fill;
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
    }
  });
}

export function commandLabel(command: DesignCommand): string {
  switch (command.type) {
    case 'document.rename':
      return 'Rename project';
    case 'artboard.background.set':
      return 'Change background';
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
    case 'image.style.set':
      return 'Change image';
    case 'shape.fill.set':
    case 'shape.style.set':
      return 'Change shape';
  }
}

export function commandMergeKey(command: DesignCommand): string | undefined {
  if (command.type === 'text.set') return `text:${command.layerId}`;
  if (command.type === 'layer.translate') return `translate:${command.layerId}`;
  if (command.type === 'layer.transform.set') return `transform:${command.layerId}`;
  if (command.type === 'text.style.set') return `text-style:${command.layerId}`;
  if (command.type === 'layer.opacity.set') return `opacity:${command.layerId}`;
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
