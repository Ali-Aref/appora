import type { Layer } from '@appora/design-document';
import { deviceBodyHeight, getDeviceFrame } from '@appora/device-library';

export type LayerBounds = {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
};

export function layerBounds(layer: Layer): LayerBounds {
  let width = 0;
  let height = 0;
  switch (layer.type) {
    case 'shape':
    case 'image':
      width = layer.width;
      height = layer.height;
      break;
    case 'text':
      width = layer.width;
      height = layer.height ?? layer.fontSize * layer.lineHeight * 2;
      break;
    case 'device': {
      const frame = getDeviceFrame(layer.deviceId, layer.deviceVersion);
      width = layer.width;
      height = frame ? deviceBodyHeight(frame, layer.width) : layer.width * 2;
      break;
    }
    case 'group':
      width = layer.width;
      height = layer.height;
      break;
  }
  return {
    x: layer.transform.x,
    y: layer.transform.y,
    width,
    height,
    rotation: layer.transform.rotation,
    scaleX: layer.transform.scaleX,
    scaleY: layer.transform.scaleY,
  };
}

export function layerContains(layer: Layer, x: number, y: number): boolean {
  if (!layer.visible) return false;
  const bounds = layerBounds(layer);
  // Approximate hit testing in layer-local space, including the layer centre
  // rotation used by the renderer.
  const radians = (-bounds.rotation * Math.PI) / 180;
  const cx = bounds.x + bounds.width / 2;
  const cy = bounds.y + bounds.height / 2;
  const dx = x - cx;
  const dy = y - cy;
  const localX = dx * Math.cos(radians) - dy * Math.sin(radians) + bounds.width / 2;
  const localY = dx * Math.sin(radians) + dy * Math.cos(radians) + bounds.height / 2;
  return (
    localX >= 0 &&
    localY >= 0 &&
    localX <= bounds.width * bounds.scaleX &&
    localY <= bounds.height * bounds.scaleY
  );
}
