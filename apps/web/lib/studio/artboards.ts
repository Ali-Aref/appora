import {
  createId,
  type Artboard,
  type CaptureSlot,
  type DesignDocument,
  type Layer,
} from '@appora/design-document';

export function deviceIdsInLayers(layers: readonly Layer[]): string[] {
  const ids: string[] = [];
  for (const layer of layers) {
    if (layer.type === 'device') ids.push(layer.deviceId);
    if (layer.type === 'group') ids.push(...deviceIdsInLayers(layer.children));
  }
  return ids;
}

export function captureSlotForArtboard(
  document: DesignDocument,
  artboard: Artboard | undefined,
): CaptureSlot | undefined {
  if (!artboard) return undefined;
  const direct = document.captureSlots.find((slot) => slot.artboardId === artboard.id);
  if (direct) return direct;
  const deviceIds = new Set(deviceIdsInLayers(artboard.layers));
  const inferred = document.captureSlots.find(
    (slot) => slot.deviceId && deviceIds.has(slot.deviceId),
  );
  if (inferred) return inferred;
  return document.captureSlots.find((slot) => !slot.artboardId);
}

export function createCaptureSlotForArtboard(artboard: Artboard, assetId?: string): CaptureSlot {
  return {
    id: createId('slot'),
    artboardId: artboard.id,
    name: artboard.name.slice(0, 120),
    description: `Capture for ${artboard.name}`,
    assetIds: assetId ? [assetId] : [],
    platform: 'universal',
  };
}

export function isPanorama(document: DesignDocument): boolean {
  return document.artboards.some((artboard) => Boolean(artboard.panorama));
}

export function nextArtboardName(document: DesignDocument): string {
  return `Screenshot ${document.artboards.length + 1}`;
}
